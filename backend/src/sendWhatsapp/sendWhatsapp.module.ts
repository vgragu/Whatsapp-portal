import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TwowayModule } from 'src/modules/twoway/twoway.module';
import { SendWhatsappController } from './sendWhatsapp.controller';
import { WhatsAppModule } from '../modules/whatsapp/whatsapp.module';
import { ConversationModule } from '../modules/conversation/conversation.module'; // ✅ Inject ConversationService
import { MessageModule } from '../message/message.module';      // ✅ Inject MessageService
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [
    ConfigModule,
    TwowayModule,
    WhatsAppModule,
    ConversationModule,
    MessageModule,
    JwtModule
  ], // ✅ Import Modules
  controllers: [SendWhatsappController],
})
export class SendWhatsappModule { }
