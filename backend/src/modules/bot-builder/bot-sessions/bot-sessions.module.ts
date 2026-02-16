import { Module } from '@nestjs/common';
import { BotSessionsService } from './bot-sessions.service';
import { BotSessionsController } from './bot-sessions.controller';
import { PrismaService } from 'src/modules/prisma/prisma.service';

@Module({
  controllers: [BotSessionsController],
  providers: [BotSessionsService, PrismaService],
  exports: [BotSessionsService],
})
export class BotSessionsModule { }
