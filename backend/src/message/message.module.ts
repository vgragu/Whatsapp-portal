// src/message/message.module.ts

import { Module } from '@nestjs/common';
import { MessageService } from './message.service';
import { MessageController } from './message.controller';
import { PrismaModule } from 'src/modules/prisma/prisma.module';
import { TwowayModule } from 'src/modules/twoway/twoway.module';  // ✅ Required to inject TwowayGateway
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    PrismaModule,
    TwowayModule,
    JwtModule   // ✅ Import TwowayModule (it exports TwowayGateway)
  ],
  controllers: [MessageController],
  providers: [
    MessageService, // ❗ TwowayGateway MUST NOT be added here
  ],
  exports: [MessageService],
})
export class MessageModule {}
