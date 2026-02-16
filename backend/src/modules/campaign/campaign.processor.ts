// src/modules/campaign/campaign.processor.ts

import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { CampaignRunnerService } from './campaign-runner.service';
import { PrismaService } from '../prisma/prisma.service';

@Processor('campaign', {
  concurrency: 20,
})
export class CampaignProcessor extends WorkerHost {
  private readonly logger = new Logger(CampaignProcessor.name);

  constructor(
    private readonly runner: CampaignRunnerService,
    private readonly prisma: PrismaService,
  ) {
    super();
  }

  // =====================================================================
  // MAIN JOB HANDLER
  // =====================================================================
  async process(job: Job) {
    if (job.name !== 'campaign-step') return;

    const { campaignId, contactId, stepId, tenantId } = job.data;

    // Fetch last run status
    const last = await this.prisma.campaignStepRun.findFirst({
      where: { campaignId, contactId, stepId },
      orderBy: { createdAt: 'desc' },
    });

    // Skip if already successful
    if (last?.status === 'success') {
      this.logger.debug(`Skipping → step already successful`);
      return;
    }

    // Skip if attempts exhausted
    if ((last?.attempts ?? 0) >= 3) {
      this.logger.warn(`Skipping → Max attempts reached`);
      return;
    }

    try {
      // ❗ Use 4 arguments ONLY (the recommended stable version)
      await this.runner.processStepForContact(
        campaignId,
        contactId,
        stepId,
        tenantId,
      );
    } catch (err) {
      this.logger.error(
        `❌ Campaign step failed → Campaign=${campaignId}, Contact=${contactId}, Step=${stepId}`,
      );
      throw err;
    }
  }

  // =====================================================================
  // LOG WORKER EVENTS
  // =====================================================================
  @OnWorkerEvent('completed')
  onComplete(job: Job) {
    this.logger.debug(`✔ Completed job ${job.id}`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: any) {
    this.logger.error(
      `❌ Job ${job.id} failed → ${error?.message || error}`,
    );
  }
}
