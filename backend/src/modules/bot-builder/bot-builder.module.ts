import { Module } from '@nestjs/common';
import { BotsModule } from './bots/bots.module';
import { BotFlowsModule } from './bot-flows/bot-flows.module';
import { BotSessionsModule } from './bot-sessions/bot-sessions.module';

@Module({
  imports: [BotsModule, BotFlowsModule, BotSessionsModule]
})
export class BotBuilderModule {}
