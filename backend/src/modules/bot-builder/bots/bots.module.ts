import { Module } from '@nestjs/common';
import { BotService } from './bots.service';
import { BotController } from './bots.controller';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { AuthModule } from 'src/modules/auth/auth.module';

@Module({
  imports: [
    AuthModule,
  ],
  controllers: [BotController],
  providers: [BotService, PrismaService],
})
export class BotsModule { }