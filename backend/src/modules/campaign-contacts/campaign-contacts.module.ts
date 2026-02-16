import { Module } from '@nestjs/common';
import { CampaignContactsService } from './campaign-contacts.service';
import { CampaignContactsController } from './campaign-contacts.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [PrismaModule, JwtModule.register({})],
  controllers: [CampaignContactsController],
  providers: [CampaignContactsService],
})
export class CampaignContactsModule {}