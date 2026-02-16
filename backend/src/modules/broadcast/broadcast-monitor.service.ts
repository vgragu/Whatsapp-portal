// src/modules/broadcast/broadcast-monitor.service.ts
import { Injectable } from '@nestjs/common';
import { Queue, QueueEvents, Job } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import IORedis from 'ioredis';
import { BroadcastGateway } from './broadcast.gateway';

@Injectable()
export class BroadcastMonitorService {
  private queue: Queue;
  private queueEvents: QueueEvents;

  constructor(
    private readonly configService: ConfigService,
    private readonly gateway: BroadcastGateway,
  ) {
    const host = this.configService.get<string>('redis.host') || process.env.REDIS_HOST || '127.0.0.1';
    const port = this.configService.get<number>('redis.port') || Number(process.env.REDIS_PORT) || 6379;
    const password = this.configService.get<string>('redis.password') || process.env.REDIS_PASSWORD;

    const connection = new IORedis({
      host,
      port,
      password,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    });

    // MUST MATCH BROADCAST QUEUE NAME
    this.queue = new Queue('broadcast', { connection });
    this.queueEvents = new QueueEvents('broadcast', { connection });

    // Queue Event Listeners
    this.queueEvents.on('completed', ({ jobId }) => {
      console.log(`✔ Broadcast Job ${jobId} completed`);
      this.gateway.emitJobEvent("jobCompleted", { jobId });
    });

    this.queueEvents.on('failed', ({ jobId, failedReason }) => {
      console.error(`❌ Broadcast Job ${jobId} failed: ${failedReason}`);
      this.gateway.emitJobEvent("jobFailed", { jobId, reason: failedReason });
    });
  }

  // -----------------------
  //  MONITORING QUERIES
  // -----------------------
  async getPendingJobs(tenantId: string) {
    //return this.queue.getJobs(['waiting', 'active', 'delayed']);
    const jobs = await this.queue.getJobs(['waiting', 'active', 'delayed']);
    // Filter by tenant
    return jobs.filter((job) => job.data?.tenantId === tenantId);
  }

  async getFailedJobs(tenantId: string) {
    //return this.queue.getFailed();
    const jobs = await this.queue.getFailed();

    return jobs.filter(job => {
      return job.data && job.data.tenantId === tenantId;
    });
  }

  /*async getCompletedJobs(tenantId:string) {
    //return this.queue.getCompleted();
    const jobs = await this.queue.getCompleted();
    
    return jobs.filter(job => {
      return job.data && job.data.tenantId === tenantId;
    });
  }*/
  /*async getCompletedJobs(
    tenantId: string,
    page: number = 1,
    limit: number = 10
  ) {
    // Ensure page & limit are valid
    page = Math.max(1, page);
    limit = Math.max(1, limit);

    const start = (page - 1) * limit; // e.g., page 2 => start = 10
    const end = start + limit - 1;    // e.g., page 2 => end = 19

    // Get paginated completed jobs (all tenants included)
    const jobs = await this.queue.getJobs(["completed"], start, end);

    // Filter only jobs for the given tenant
    const filtered = jobs.filter(job => job.data?.tenantId === tenantId);

    // Get total completed job count (entire queue)
    const totalCompleted = await this.queue.getJobCountByTypes("completed");

    // Total pages for ALL completed jobs
    const totalPages = Math.ceil(totalCompleted / limit);

    return {
      page,
      limit,
      totalPages,
      totalCompleted,
      count: filtered.length, // number of results for this tenant in this page
      jobs: filtered,
    };
  }*/
  async getCompletedJobs(
    tenantId: string,
    page: number = 1,
    limit: number = 10
  ) {
    page = Math.max(1, page);
    limit = Math.max(1, limit);

    // Internal scan settings
    const scanSize = 100; // jobs to fetch per scan
    let cursorStart = 0;
    let allTenantJobs: any[] = [];

    // Scan ALL completed jobs in chunks
    while (true) {
      const jobs = await this.queue.getJobs(
        ["completed"],
        cursorStart,
        cursorStart + scanSize - 1
      );

      if (jobs.length === 0) break; // no more jobs

      // Push only jobs for this tenant
      allTenantJobs.push(
        ...jobs.filter((job) => job.data?.tenantId === tenantId)
      );

      cursorStart += scanSize;
    }

    // TRUE total jobs for that tenant
    const totalTenantJobs = allTenantJobs.length;

    // TRUE total pages for that tenant
    const totalPages = Math.ceil(totalTenantJobs / limit) || 1;

    // Slice the jobs for this page
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginated = allTenantJobs.slice(startIndex, endIndex);

    return {
      page,
      limit,
      totalPages,
      totalCompleted: totalTenantJobs, // correct tenant-based count
      count: paginated.length,
      jobs: paginated,
    };
  }

  /*async getQueueStats(tenantId:string) {
    const [waiting, active, delayed, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getDelayedCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return {
      waiting,
      active,
      delayed,
      completed,
      failed,
      total: waiting + active + delayed + completed + failed,
    };
  }*/
  async getQueueStats(tenantId: string) {
    // Fetch jobs by status
    const waiting = await this.queue.getJobs(["waiting"]);
    const active = await this.queue.getJobs(["active"]);
    const delayed = await this.queue.getJobs(["delayed"]);
    const completed = await this.queue.getJobs(["completed"]);
    const failed = await this.queue.getJobs(["failed"]);

    // Filter by tenantId
    const filterByTenant = (jobs) =>
      jobs.filter((job) => job.data?.tenantId === tenantId);

    const w = filterByTenant(waiting).length;
    const a = filterByTenant(active).length;
    const d = filterByTenant(delayed).length;
    const c = filterByTenant(completed).length;
    const f = filterByTenant(failed).length;

    return {
      waiting: w,
      active: a,
      delayed: d,
      completed: c,
      failed: f,
      total: w + a + d + c + f,
    };
  }

  // -----------------------
  //  JOB CONTROL
  // -----------------------
  async retryJob(jobId: string): Promise<Job> {
    const job = await this.queue.getJob(jobId);

    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    const state = await job.getState();

    // Completed job ⇒ recreate new broadcast job
    if (state === "completed") {
      console.log(`🔄 Broadcast job completed earlier → recreating...`);
      return this.recreateBroadcast(job);
    }

    // Failed job ⇒ retry
    if (state === "failed") {
      console.log(`🔁 Retrying failed broadcast job ${jobId}`);
      await job.retry();
      return job;
    }

    // Any active/waiting job
    return job;
  }

  private async recreateBroadcast(job: Job): Promise<Job> {
    const data = job.data;

    if (!data.broadcastId || !data.recipients) {
      throw new Error(`Invalid broadcast job data`);
    }

    console.log(`🚀 Recreating broadcast job for broadcastId=${data.broadcastId}`);

    const newJob = await this.queue.add("broadcast", data, {
      attempts: 3,
      backoff: { type: "exponential", delay: 5000 },
      removeOnComplete: true,
    });

    return newJob;
  }

  async removeJob(jobId: string) {
    if (jobId.startsWith("repeat:")) {
      const repeatables = await this.queue.getRepeatableJobs();

      const match = repeatables.find(r =>
        r.key.includes(jobId.split(":")[1])
      );

      if (!match) throw new Error("Repeatable job scheduler key not found");

      // FIX → removeJobScheduler expects a string, not an object
      return await this.queue.removeJobScheduler(match.key);
    }

    // Normal job
    const job = await this.queue.getJob(jobId);
    if (!job) throw new Error(`Job ${jobId} not found`);

    await job.remove();
    return true;
  }

  async cleanCompletedJobs(): Promise<string[]> {
    return this.queue.clean(1000, 1000, "completed");
  }

  async cleanFailedJobs(): Promise<string[]> {
    return this.queue.clean(1000, 1000, "failed");
  }

  async cleanAllJobs(): Promise<{ removed: number }> {
    let removed = 0;

    // 1️⃣ Clean standard job states WITHOUT touching repeatable jobs
    const states: ('waiting' | 'delayed' | 'active' | 'completed' | 'failed' | 'paused')[] = [
      'waiting',
      'delayed',
      'active',
      'completed',
      'failed',
      'paused',
    ];

    for (const state of states) {
      const jobs = await this.queue.getJobs([state], 0, 10000);

      for (const job of jobs) {
        // ❗ Skip repeatable jobs here
        if (job.opts.repeat || (job as any).repeatJobKey) {
          console.log(`⏩ Skipping repeatable job ${job.id} during normal cleanup`);
          continue;
        }

        await job.remove();
        removed++;
      }
    }

    // 2️⃣ Clean repeatable cron/interval jobs
    const repeatables = await this.queue.getRepeatableJobs();
    for (const rpt of repeatables) {
      console.log(`🧹 Removing repeatable job key ${rpt.key}`);
      await this.queue.removeRepeatableByKey(rpt.key);
      removed++;
    }

    // 3️⃣ Clean orphaned keys + delayed jobs
    await this.queue.drain(true);
    await this.queue.clean(0, 10000, 'completed');
    await this.queue.clean(0, 10000, 'failed');

    return { removed };
  }

}
