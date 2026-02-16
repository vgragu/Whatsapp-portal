// src/modules/broadcast/broadcast.processor.ts

import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { BroadcastService } from './broadcast.service';
import { Job } from 'bullmq';
import { socketServer } from './broadcast.gateway';

@Processor('broadcast')
export class BroadcastProcessor extends WorkerHost {
  constructor(private readonly broadcastService: BroadcastService) {
    super();
  }

  /**
   * ==========================================================
   * MAIN ENTRY FOR ALL BULLMQ JOB TYPES
   * BullMQ DOES NOT USE @Process(), so we route manually
   * ==========================================================
   */
  async process(job: Job) {
    console.log("📨 Processing job:", job.name);

    switch (job.name) {
      case "broadcast":
        return this.handleMainBroadcast(job);

      case "broadcasts":
        return this.handleMainBroadcast(job);

      case "retryRecipient":
        return this.handleRetryRecipient(job);

      default:
        console.warn("⚠ Unknown job type:", job.name);
        return { status: "ignored" };
    }
  }

  /**
   * ==========================================================
   * MAIN BROADCAST JOB (loops all recipients)
   * ==========================================================
   */
  async handleMainBroadcast(job: Job) {
    const { broadcastId, recipients, tenantId } = job.data;

    if (!broadcastId || !recipients) {
      console.error('❌ Invalid job data:', job.data);
      return { status: 'skipped' };
    }

    const total = recipients.length;
    let processed = 0;

    try {
      // 1. Mark as processing
      await this.broadcastService.updateStatus(broadcastId, "processing");

      for (let i = 0; i < recipients.length; i++) {
        const r = recipients[i];

        await this.broadcastService.sendMessageToRecipient(
          broadcastId,
          r.id,
          r.phone,
          tenantId,
        );

        processed++;

        // socket.io progress event
        socketServer?.emit("broadcastProgress", {
          jobId: job.id,
          processed,
          total,
        });

        await job.updateProgress({ processed, total });
      }

      // 2. Mark as completed
      await this.broadcastService.updateStatus(broadcastId, "completed");

      return { status: "completed" };
    } catch (error) {
      console.error(`❌ Broadcast ${broadcastId} failed:`, error);
      await this.broadcastService.updateStatus(broadcastId, "failed");
      throw error;
    }
  }

  /**
   * ==========================================================
   * RETRY ONE RECIPIENT JOB
   * ==========================================================
   */
  async handleRetryRecipient(job: Job) {
    const { broadcastId, recipientId, phone, tenantId } = job.data;

    console.log("🔁 RETRY JOB:", job.data);

    await this.broadcastService.sendMessageToRecipient(
      broadcastId,
      recipientId,
      phone,
      tenantId,
    );

    return { status: "retried" };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: any) {
    console.log(`✔ Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: any, err: Error) {
    console.error(`❌ Job ${job.id} failed:`, err?.message);
  }
}
