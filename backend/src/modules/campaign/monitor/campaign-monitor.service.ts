import { Injectable } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import { Queue } from "bullmq";

@Injectable()
export class CampaignMonitorService {
  constructor(@InjectQueue("campaign") private queue: Queue) {}

  getPending() {
    return this.queue.getWaiting();
  }

  getFailed() {
    return this.queue.getFailed();
  }

  getCompleted() {
    return this.queue.getCompleted();
  }

  async retry(jobId: string) {
    const job = await this.queue.getJob(jobId);
    if (!job) throw new Error("Job not found");
    await job.retry();
    return { success: true };
  }
}
