import { Module } from '@nestjs/common';
import { ConversationService } from './conversation.service';
import { ConversationController } from './conversation.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { GetAccountDetails } from 'src/shared/service/getAccountDetails.service';
import { MyLogger } from '../logger/logger.service';
import { TwowayModule } from '../twoway/twoway.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    PrismaModule,
    TwowayModule,
    AuthModule
  ],
  controllers: [ConversationController],
  providers: [ConversationService, GetAccountDetails, MyLogger],
  exports: [ConversationService],
})
export class ConversationModule { }
