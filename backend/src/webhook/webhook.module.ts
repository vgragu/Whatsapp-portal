// src/modules/webhook/webhook.module.ts
import { Module } from '@nestjs/common';
import { WebhookController } from './webhook.controller';

import { TwowayModule } from 'src/modules/twoway/twoway.module';
import { ConversationModule } from 'src/modules/conversation/conversation.module';
import { MessageModule } from 'src/message/message.module';
import { BotTriggerModule } from 'src/modules/bot-trigger/bot-trigger.module';
import { PrismaModule } from 'src/modules/prisma/prisma.module';

@Module({
  imports: [
    TwowayModule,
    ConversationModule,
    MessageModule,
    BotTriggerModule,
    PrismaModule,       //  ✅ REQUIRED
  ],
  controllers: [WebhookController],
})
export class WebhookModule {}
