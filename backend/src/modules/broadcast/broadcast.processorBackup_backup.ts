// src/modules/broadcast/broadcast.processor.ts
import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { BroadcastService } from './broadcast.service';
import { Job } from 'bullmq';

// 👇 Import GLOBAL WebSocket server from gateway
import { socketServer } from './broadcast.gateway';

@Processor('broadcast')
export class BroadcastProcessor extends WorkerHost {
  constructor(private readonly broadcastService: BroadcastService) {
    super();
  }

  /**
   * PROCESS ONE BROADCAST JOB
   * This job contains ALL recipients → loop inside it
   */
  async process(job: Job) {
    const { broadcastId, recipients, tenantId } = job.data;

    if (!broadcastId || !recipients) {
      console.error('❌ Invalid job data:', job.data);
      return { status: 'skipped' };
    }

    const total = recipients.length;
    let processed = 0;

    // LOOP ALL RECIPIENTS
    for (let i = 0; i < recipients.length; i++) {
      const r = recipients[i];

      await this.broadcastService.sendMessageToRecipient(
        broadcastId,
        r.id,
        r.phone,
        tenantId
      );

      processed++;

      // REAL-TIME SOCKET PROGRESS UPDATE
      if (!socketServer) {
        console.log("❌ socketServer is NULL — cannot emit progress");
      } else {
        console.log("🔥 Worker emitting progress:", {
          jobId: job.id,
          processed,
          total,
        });

        socketServer.emit("broadcastProgress", {
          jobId: job.id,   // MUST MATCH pendingJobs[*].id
          processed,
          total,
        });
      }

      // Update BullMQ internal progress (optional but good)
      await job.updateProgress({ processed, total });
    }

    return { status: 'completed' };
  }

  @OnWorkerEvent('completed')
  onCompleted(job: any) {
    console.log(`✔ Broadcast job ${job.id} fully completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: any, err: Error) {
    console.error(`❌ Broadcast job ${job.id} failed:`, err?.message);
  }
}
