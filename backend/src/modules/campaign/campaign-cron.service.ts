// src/modules/campaign/campaign-cron.service.ts

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CampaignQueueService } from './campaign-queue.service';

@Injectable()
export class CampaignCronService {
  private readonly logger = new Logger(CampaignCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: CampaignQueueService,
  ) {}

  // =====================================================================
  // CRON RUNNER — EXECUTE SCHEDULED CAMPAIGNS
  // =====================================================================
  async checkAndRunScheduledCampaigns() {
    const now = new Date();

    // Fetch campaigns that should start now
    const campaignsToRun = await this.prisma.campaign.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: { lte: now },
      },
      include: {
        subscribers: true,
        steps: true,
      },
    });

    if (!campaignsToRun.length) {
      this.logger.debug('⏳ No scheduled campaigns ready to run');
      return;
    }

    for (const campaign of campaignsToRun) {
      this.logger.log(`🚀 Starting scheduled campaign → ${campaign.id}`);

      // ---------------------------------------------------------
      // COLLECT CONTACTS
      // ---------------------------------------------------------
      const contacts = campaign.subscribers.map((s) => ({
        contactId: s.contactId,
      }));

      if (contacts.length === 0) {
        this.logger.warn(
          `⚠️ Scheduled campaign has NO subscribers → ${campaign.id}`,
        );

        // Mark campaign as completed if no contacts exist
        await this.prisma.campaign.update({
          where: { id: campaign.id },
          data: { status: 'completed' },
        });

        continue;
      }

      // ---------------------------------------------------------
      // NORMALIZE STEPS
      // ---------------------------------------------------------
      const normalizedSteps = campaign.steps
        .sort((a, b) => a.order - b.order)
        .map((step) => ({
          id: step.id,
          delay: typeof step.delay === 'number' ? step.delay : 0, // convert null → 0
        }));

      if (normalizedSteps.length === 0) {
        this.logger.warn(
          `⚠️ Scheduled campaign has NO steps → ${campaign.id}`,
        );

        await this.prisma.campaign.update({
          where: { id: campaign.id },
          data: { status: 'completed' },
        });

        continue;
      }

      // ---------------------------------------------------------
      // ENQUEUE JOBS (uses stagger logic from queue service)
      // ---------------------------------------------------------
      await this.queue.enqueueCampaign(
        campaign.id,
        contacts,
        normalizedSteps,
        campaign.businessId,
      );

      // ---------------------------------------------------------
      // UPDATE STATUS → running
      // ---------------------------------------------------------
      await this.prisma.campaign.update({
        where: { id: campaign.id },
        data: { status: 'running' },
      });

      this.logger.log(
        `✔ Campaign started → ${campaign.id} | contacts=${contacts.length} | steps=${normalizedSteps.length}`,
      );
    }
  }
}
