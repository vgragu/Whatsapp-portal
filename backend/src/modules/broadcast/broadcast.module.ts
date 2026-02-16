import { Module } from '@nestjs/common';
import { BroadcastService } from './broadcast.service';
import { BroadcastController } from './broadcast.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { HttpModule } from '@nestjs/axios';
import { BullModule } from '@nestjs/bullmq';
import { BroadcastProcessor } from './broadcast.processor';
import { WebhookController } from './webhook.controller';
import { BroadcastMonitorService } from './broadcast-monitor.service';
import { BroadcastMonitorController } from './broadcast-monitor.controller';
import { BroadcastGateway } from './broadcast.gateway';
import { TenantService } from '../tenant/tenant.service';
import { TwowayModule } from '../twoway/twoway.module';   // ✅ ADD THIS
import { TwowayGateway } from '../twoway/twoway.gateway';
import { BotTriggerModule } from '../bot-trigger/bot-trigger.module';
import { BotBuilderModule } from '../bot-builder/bot-builder.module';
import { BotSessionsModule } from '../bot-builder/bot-sessions/bot-sessions.module';
import { BotFlowsModule } from '../bot-builder/bot-flows/bot-flows.module';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { GetAccountDetails } from 'src/shared/services/getAccountDetails.service';
import { MyLogger } from 'src/modules/logger/logger.service';
import { JwtModule } from '@nestjs/jwt';
import { ConversationModule } from '../conversation/conversation.module';
import { MessageModule } from 'src/message/message.module';

@Module({
  imports: [
    PrismaModule,
    HttpModule,
    BullModule.registerQueue({ name: 'broadcast' }),
    JwtModule.register({}),
    TwowayModule,
    ConversationModule,
    MessageModule,
    BotTriggerModule,   // ✅ Bot Triggers
    BotBuilderModule,   // ✅ Flow Engine (via exports fix)
    BotSessionsModule,  // ✅ Sessions
    BotFlowsModule,     // ✅ Flow Engine Service
    WhatsAppModule,     // ✅ Send Reply
  ],
  controllers: [
    BroadcastController,
    WebhookController,
    BroadcastMonitorController,
  ],
  providers: [
    GetAccountDetails,
    BroadcastService,
    BroadcastProcessor,
    BroadcastMonitorService,
    BroadcastGateway,
    TenantService,
    TwowayGateway, // ⬅ Optional but safe to include
    MyLogger,
  ],
})
export class BroadcastModule { }
