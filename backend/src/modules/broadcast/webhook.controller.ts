import {
  Controller,
  Post,
  Body,
  HttpException,
  HttpStatus,
  Get,
  Query,
  UseGuards,
} from '@nestjs/common';
import * as mime from 'mime-types';

import { writeFile } from 'fs/promises';
import * as path from 'path';
import { BroadcastService } from './broadcast.service';
import { TenantService } from '../tenant/tenant.service';
import { TwowayGateway } from '../twoway/twoway.gateway';
import { BotTriggerService } from '../bot-trigger/bot-trigger.service';
import { BotSessionsService } from '../bot-builder/bot-sessions/bot-sessions.service';
import { FlowEngineService } from '../bot-builder/bot-flows/flow-engine.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { MessageService } from 'src/message/message.service';
import { ConversationService } from '../conversation/conversation.service';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service';

const API_BASE = 'https://dev-wa-api.nibavlifts.com/api';

function normalizePhone(phone: string) {
  let n = phone.replace(/\D/g, '');
  if (n.length === 10) return `91${n}`;
  if (n.length === 12 && n.startsWith('91')) return n;
  return n;
}



// const processedMessages = new Set<string>();

@Controller('webhooks')
//@UseGuards(PortalAuthGuard)
export class WebhookController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly conversationService: ConversationService,
    private readonly messageService: MessageService,
    private readonly httpService: HttpService,
    private readonly tenantService: TenantService,
    private readonly gateway: TwowayGateway,
    private readonly botTriggerService: BotTriggerService,
    private readonly botSessionsService: BotSessionsService,
    private readonly flowEngineService: FlowEngineService,
    private readonly whatsAppService: WhatsAppService,
  ) { }



  @Get()
  verifyWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN;

    if (mode && token === VERIFY_TOKEN) {
      console.log('🟢 WEBHOOK VERIFIED!');
      return challenge; // Meta expects plain challenge
    }

    console.log('🔴 WEBHOOK VERIFICATION FAILED!');
    throw new HttpException('Verification failed', HttpStatus.FORBIDDEN);
  }

  @Post()
  async handleWebhook(@Body() data: any) {
    try {
      console.log('📥 RAW WEBHOOK:\n', JSON.stringify(data, null, 2));

      const entry = data.entry?.[0];
      const change = entry?.changes?.[0];
      const messages = change?.value?.messages;

      if (!messages || messages.length === 0) {
        return { success: true };
      }

      const phoneNumberId = change?.value?.metadata?.phone_number_id;

      const tenant =
        await this.tenantService.findByPhoneNumberId(phoneNumberId);

      const businessId = tenant.id;

      for (const msg of messages) {
        const waMessageId = msg.id;
        const phone = normalizePhone(msg.from);
        const msgType = msg.type;

        let textMsg = '';

        // =========================
        // EXTRACT TEXT
        // =========================
        if (msgType === 'text') {
          textMsg = msg.text?.body?.trim() || '';
        }

        

        if (msgType === 'interactive') {
          const interactive = msg.interactive;
          textMsg =
            interactive?.button_reply?.title ||
            interactive?.list_reply?.title ||
            '';
        }

        console.log(
          '📩 INBOUND:',
          phone,
          'TYPE:',
          msgType,
          'TEXT:',
          textMsg,
        );

        // =========================
        // CONVERSATION
        // =========================
        const conversation =
          await this.conversationService.getOrCreateConversation(
            phone,
            businessId,
          );

        let savedInbound: any;


// =====================================================
// 📍 LOCATION MESSAGE (INBOUND ONLY)
// =====================================================
if (msgType === 'location') {
  try {
    const lat = msg.location?.latitude;
    const lng = msg.location?.longitude;

    if (typeof lat !== 'number' || typeof lng !== 'number') {
      continue;
    }

    const name = msg.location?.name ?? null;
    const address = msg.location?.address ?? null;

    const savedInbound = await this.messageService.create(
      conversation.id,
      {
        whatsappMessageId: waMessageId,
        mediaType: 'location',
        latitude: lat,
        longitude: lng,
        locationName: name,
        locationAddress: address,
        direction: 'INBOUND',
        senderId: phone,
      },
    );

    this.gateway.sendNewMessage(conversation.id, {
      ...savedInbound,
      phoneNumber: phone,
      businessId,
    });

    continue;
  } catch (err: any) {
    if (err.code === 'P2002') {
      console.log('⚠️ Duplicate location webhook ignored:', waMessageId);
      continue;
    }
    console.error('❌ Location processing failed:', err.message);
    continue;
  }
}



        // =====================================================
        // MEDIA MESSAGE
        // =====================================================
        if (
          ['image', 'video', 'audio', 'document', 'sticker'].includes(msgType)
        ) {
          const mediaObj =
            msg.image ||
            msg.video ||
            msg.audio ||
            msg.document ||
            msg.sticker;

          if (!mediaObj?.id) continue;

          const mediaId = mediaObj.id;

          try {
            // download meta
            const mediaMeta = await firstValueFrom(
              this.httpService.get(
                `https://graph.facebook.com/v20.0/${mediaId}`,
                {
                  headers: {
                    Authorization: `Bearer ${tenant.accessToken}`,
                  },
                },
              ),
            );

            const binary = await firstValueFrom(
              this.httpService.get(mediaMeta.data.url, {
                responseType: 'arraybuffer',
                headers: {
                  Authorization: `Bearer ${tenant.accessToken}`,
                },
              }),
            );

            // 1. Try to get extension from Meta's mime_type metadata
            let ext = mime.extension(mediaMeta.data.mime_type);

            // 2. Fallback to mime_type in the message object
            if (!ext && mediaObj.mime_type) {
              ext = mime.extension(mediaObj.mime_type);
            }

            // 3. Fallback to filename extension for documents
            if (!ext && msgType === 'document' && mediaObj.filename) {
              const parts = mediaObj.filename.split('.');
              if (parts.length > 1) ext = parts.pop().toLowerCase();
            }

            // 4. Final hardcoded fallbacks
            if (!ext) {
              ext =
                msgType === 'image'
                  ? 'jpg'
                  : msgType === 'video'
                    ? 'mp4'
                    : msgType === 'audio'
                      ? 'ogg'
                      : 'bin';
            }

            // Fix common ogg/oga audio extension
            if (msgType === 'audio' && ext === 'oga') ext = 'ogg';

            const filename = `${Date.now()}-${mediaId}.${ext}`;
            const filePath = path.join(process.cwd(), 'uploads', filename);

            await writeFile(filePath, binary.data);

            const mediaUrl = `/uploads/${filename}`;

            // ✅ INSERT FIRST (dedup safe)
            try {
              savedInbound = await this.messageService.create(
                conversation.id,
                {
                  whatsappMessageId: waMessageId,
                  mediaId,
                  mediaUrl,
                  mediaType: msgType,
                  filename: mediaObj.filename || null,
                  direction: 'INBOUND',
                  senderId: phone,
                },
              );
            } catch (err) {
              if (err.code === 'P2002') {
                console.log('⚠️ Duplicate webhook ignored:', waMessageId);
                continue;
              }
              throw err;
            }

            // socket
            this.gateway.sendNewMessage(conversation.id, {
              ...savedInbound,
              phoneNumber: phone,
              businessId,
            });

            continue;
          } catch (err) {
            console.error('❌ Media processing failed:', err.message);
            continue;
          }
        }

        // =====================================================
        // TEXT MESSAGE
        // =====================================================
        try {
          savedInbound = await this.messageService.create(conversation.id, {
            whatsappMessageId: waMessageId,
            content: textMsg,
            direction: 'INBOUND',
            senderId: phone,
          });
        } catch (err) {
          if (err.code === 'P2002') {
            console.log('⚠️ Duplicate webhook ignored:', waMessageId);
            continue;
          }
          throw err;
        }

        // socket emit
        this.gateway.sendNewMessage(conversation.id, {
          ...savedInbound,
          phoneNumber: phone,
          businessId,
        });

        // =====================================================
        // 🤖 BOT ENGINE (UNCHANGED LOGIC)
        // =====================================================
        const activeSession =
          await this.botSessionsService.findActiveSession(
            phone,
            businessId,
          );

        let handledByFlow = false;

        if (activeSession) {
          try {
            const result = await this.flowEngineService.handleMessage(
              phone,
              businessId,
              activeSession.botId,
              textMsg,
            );

            const responses = result?.responses || [];

            if (responses.length > 0) handledByFlow = true;

            for (const resp of responses) {
              try {
                if (resp.type === 'text') {
                  if (resp.buttons) {
                    await this.whatsAppService.sendInteractiveButtons(
                      phone,
                      resp.content,
                      resp.buttons,
                      businessId,
                    );
                  } else {
                    await this.whatsAppService.sendTextMessage(
                      phone,
                      resp.content,
                      businessId,
                    );
                  }
                }

                if (
                  ['image', 'video', 'audio', 'document'].includes(resp.type)
                ) {
                  if (!resp.mediaId) continue;

                  await this.whatsAppService.sendMediaById(
                    phone,
                    resp.type,
                    resp.mediaId,
                    resp.caption || '',
                    businessId,
                  );
                }
              } catch (e) {
                console.error('❌ Bot send failed:', e.message);
              }
            }
          } catch (err) {
            console.error('❌ Flow engine error:', err.message);
          }
        }

        if (!handledByFlow) {
          await this.botTriggerService.processInboundMessage(
            businessId,
            phone,
            textMsg,
          );
        }
      }

      return { success: true };
    } catch (err) {
      console.error('❌ Webhook Error:', err);
      throw new HttpException(
        'Webhook failed',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

}
