import { Module } from '@nestjs/common';
import { BotTriggerService } from './bot-trigger.service';
import { BotTriggerController } from './bot-trigger.controller';

import { PrismaModule } from '../prisma/prisma.module';
import { BotBuilderModule } from '../bot-builder/bot-builder.module';  // ⭐ REQUIRED
import { JwtModule } from '@nestjs/jwt';
import { WhatsAppModule } from '../whatsapp/whatsapp.module';
import { MessageModule } from 'src/message/message.module';
import { TwowayModule } from '../twoway/twoway.module';
import { ConversationModule } from '../conversation/conversation.module';

@Module({
  imports: [
    PrismaModule,      // ⭐ Needed for PrismaService
    BotBuilderModule,  // ⭐ Needed because it exports FlowEngineService
    JwtModule.register({}), // ⭐ Fix: Provide JwtService for PortalAuthGuard
    WhatsAppModule,
    MessageModule,
    TwowayModule,
    ConversationModule,
  ],
  controllers: [BotTriggerController],
  providers: [BotTriggerService],
  exports: [BotTriggerService],
})
export class BotTriggerModule { }
