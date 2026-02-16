// src/modules/campaign/campaign.module.ts

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';

import { PrismaModule } from '../prisma/prisma.module';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';

import { CampaignsService } from './campaign.service';
import { CampaignQueueService } from './campaign-queue.service';
import { CampaignRunnerService } from './campaign-runner.service';
import { CampaignProcessor } from './campaign.processor';
import { CampaignCronService } from './campaign-cron.service';

import { CampaignsController } from './campaign.controller';
import { ConversationMessageService } from './conversation-message.service';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    PrismaModule,
    BullModule.registerQueue({
      name: 'campaign',
    }),
    WhatsAppModule,
    JwtModule.register({})
  ],

  controllers: [CampaignsController],

  providers: [
    CampaignsService,
    CampaignQueueService,
    CampaignRunnerService,
    CampaignProcessor,
    CampaignCronService,
    ConversationMessageService
  ],

  exports: [
    CampaignsService,
    CampaignQueueService,
    CampaignRunnerService,
  ],
})
export class CampaignModule {}