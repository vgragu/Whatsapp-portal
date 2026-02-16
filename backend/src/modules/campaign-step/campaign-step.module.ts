// src/modules/campaign-step/campaign-step.module.ts

import { Module } from '@nestjs/common';
import { CampaignStepService } from './campaign-step.service';
import { CampaignStepController } from './campaign-step.controller';
import { PrismaModule } from '../prisma/prisma.module'; 
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [PrismaModule, JwtModule.register({})],

  controllers: [CampaignStepController],

  providers: [CampaignStepService],

  // 👇 Export service so CampaignsModule / Runner can use it if needed
  exports: [CampaignStepService],
})
export class CampaignStepModule {}
