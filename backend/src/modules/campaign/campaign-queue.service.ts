// src/modules/campaign/campaign-queue.service.ts

import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CampaignQueueService {
  private readonly logger = new Logger(CampaignQueueService.name);
  private readonly MAX_ATTEMPTS = 3;

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue('campaign') private readonly queue: Queue,
  ) { }

  async enqueueJob(campaignId: string, contactId: string, stepId: string, tenantId: string, delay = 0) {
    // 1️⃣ Check if exists
    let run = await this.prisma.campaignStepRun.findFirst({
      where: { campaignId, contactId, stepId },
      orderBy: { createdAt: 'desc' },
    });

    // 2️⃣ Skip if success or max attempts
    if (run?.status === 'success') return;
    if ((run?.attempts ?? 0) >= this.MAX_ATTEMPTS) return;

    // 3️⃣ Create PENDING run if not exists
    // This ensures UI shows "Pending" immediately
    if (!run) {
      run = await this.prisma.campaignStepRun.create({
        data: {
          campaignId,
          contactId,
          stepId,
          status: 'pending',
          attempts: 0,
        },
      });
    }

    const stagger = Math.floor(Math.random() * 200) + 100;

    await this.queue.add(
      'campaign-step',
      { campaignId, contactId, stepId, tenantId },
      { delay: delay + stagger, attempts: 1, backoff: undefined, removeOnComplete: true },
    );
  }

  async enqueueCampaign(
    campaignId: string,
    contacts: Array<{ contactId: string }>,
    steps: Array<{ id: string; delay?: number }>,
    tenantId: string,
  ) {
    const jobs: any[] = [];
    let idx = 0;

    // ⚡ Bulk create runs first (optimization)
    // We need to know which ones already exist to avoid duplicates/errors
    // But for simplicity and safety, we check one by one or we could upsert.
    // Given the loop, let's keep it simple for now, but ensure creation.

    for (const c of contacts) {
      for (const s of steps) {
        idx++;

        let run = await this.prisma.campaignStepRun.findFirst({
          where: { campaignId, contactId: c.contactId, stepId: s.id },
          orderBy: { createdAt: 'desc' },
        });

        if (run?.status === 'success') continue;
        if ((run?.attempts ?? 0) >= this.MAX_ATTEMPTS) continue;

        if (!run) {
          await this.prisma.campaignStepRun.create({
            data: {
              campaignId,
              contactId: c.contactId,
              stepId: s.id,
              status: 'pending',
              attempts: 0,
            },
          });
        }

        const delayMs = (s.delay ?? 0) * 60000;
        const stagger = (idx * 120) % 500;

        jobs.push({
          name: 'campaign-step',
          data: {
            campaignId,
            contactId: c.contactId,
            stepId: s.id,
            tenantId,
          },
          opts: {
            delay: delayMs + stagger,
            attempts: 1,
            backoff: undefined,
            removeOnComplete: true,
          },
        });
      }
    }

    if (jobs.length) {
      await this.queue.addBulk(jobs);
    }
  }
}
