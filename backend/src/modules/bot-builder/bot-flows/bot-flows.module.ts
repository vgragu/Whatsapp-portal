import { Module } from '@nestjs/common';
import { BotFlowsService } from './bot-flows.service';
import { BotFlowsController } from './bot-flows.controller';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { GetAccountDetails } from 'src/shared/services/getAccountDetails.service';
import { MyLogger } from 'src/modules/logger/logger.service';
import { FlowEngineService } from './flow-engine.service';
import { BotSessionsModule } from '../bot-sessions/bot-sessions.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [BotSessionsModule, JwtModule.register({})],
  controllers: [BotFlowsController, MediaController],
  providers: [BotFlowsService, PrismaService, GetAccountDetails, MediaService, MyLogger, FlowEngineService],
  exports: [FlowEngineService],
})
export class BotFlowsModule { }
