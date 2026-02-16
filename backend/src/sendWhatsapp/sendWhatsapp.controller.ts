import {
  Controller,
  Post,
  Body,
  HttpException,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { TwowayGateway } from 'src/modules/twoway/twoway.gateway';
import { WhatsAppService } from 'src/modules/whatsapp/whatsapp.service';
import { ConversationService } from 'src/modules/conversation/conversation.service';
import { MessageService } from 'src/message/message.service';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

@Controller('sendWhatsapp')

export class SendWhatsappController {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
    private readonly gateway: TwowayGateway,
    private readonly whatsAppService: WhatsAppService,
    private readonly conversationService: ConversationService,
    private readonly messageService: MessageService,
  ) { }

  // ✅ FINAL NORMALIZER (SAFE & STRICT)
  normalize(phone: string): string {
    if (!phone) return '';

    // Remove all non-numeric characters
    let cleaned = phone.replace(/\D/g, '');

    // Remove leading international prefix 00
    if (cleaned.startsWith('00')) {
      cleaned = cleaned.slice(2);
    }

    // Remove leading zero
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.slice(1);
    }

    // Fix double country code (9191xxxxxxxx)
    if (cleaned.startsWith('9191') && cleaned.length > 12) {
      cleaned = cleaned.slice(2);
    }

    // Valid Indian number (91 + 10 digits)
    if (cleaned.startsWith('91') && cleaned.length === 12) {
      return cleaned;
    }

    // Local Indian number (10 digits)
    if (cleaned.length === 10) {
      return '91' + cleaned;
    }

    // Allow international numbers (10-16 digits)
    if (cleaned.length > 10 && cleaned.length <= 16) {
      return cleaned;
    }

    // For any other number, just return the cleaned version
    // This allows short codes, test numbers, or unexpected formats to pass to the provider
    return cleaned;
  }

  @Post('template')
async sendTemplate(
  @Body('to') to: string,
  @Body('templateId') templateId: string,
  @Body('businessId') businessId: string,
  @Body('contact') contact?: any,
  @Body('customComponents') customComponents?: any[],
) {
  if (!to || !templateId || !businessId) {
    throw new HttpException("Missing required fields", 400);
  }

  const normalized = this.normalize(to);

  // 🔥 1️⃣ Send template via WhatsAppService
let waMsgId: string;

try {
  waMsgId = await this.whatsAppService.sendTemplateMessageFromDB(
    businessId,
    normalized,
    templateId,
    contact || {},
    customComponents || []
  );
} catch (err: any) {
  console.error("❌ META TEMPLATE FAILED:", err.message);

  throw new HttpException(
    {
      error: "Template send failed",
      details: err.message,
    },
    HttpStatus.BAD_REQUEST,
  );
}

// 🚨 STOP if Meta didn't return ID
if (!waMsgId) {
  throw new HttpException(
    "Meta did not return message ID",
    HttpStatus.BAD_REQUEST,
  );
}


  // 🔥 2️⃣ Get/Create conversation
  const conversation =
    await this.conversationService.getOrCreateConversation(
      normalized,
      businessId,
    );

  // 🔥 3️⃣ Save outbound message
// 🔥 GET TEMPLATE FROM DB
// 🔥 GET TEMPLATE FROM DB
const template = await this.prisma.template.findUnique({
  where: { id: templateId },
});

// 🔥 BUILD TEMPLATE PREVIEW TEXT SAFELY
let previewText = template?.name || "Template message";

const components = (template?.components || []) as any[];

const body = components.find((c) => c.type === "BODY");

if (body?.text) {
  previewText = body.text
    .replace(/<[^>]*>/g, "")
    .replace(/{{\s*1\s*}}/g, contact?.firstName || "")
    .replace(/{{\s*2\s*}}/g, contact?.lastName || "")
    .replace(/{{\s*3\s*}}/g, contact?.city || "")
    .replace(/{{\s*4\s*}}/g, contact?.country || "")
    .replace(/{{\s*5\s*}}/g, contact?.phone || "")
    .trim();
}


// 🔥 SAVE REAL TEMPLATE TEXT IN CHAT
// 🔥 Use different variable name
const templateComponents = (template?.components || []) as any[];

const header = templateComponents.find((c) => c.type === "HEADER");

let mediaType: string | undefined;

if (header?.format === "IMAGE") mediaType = "image";
if (header?.format === "VIDEO") mediaType = "video";
if (header?.format === "DOCUMENT") mediaType = "document";


const savedMessage = await this.messageService.create(
  conversation.id,
  {
    content: previewText,
    direction: "OUTBOUND",
    senderId: "agent_system",
    whatsappMessageId: waMsgId,

    // ⭐ ADD THESE
    mediaType,
    mediaId: template?.sendMediaId || undefined,
  },
);



  // 🔥 4️⃣ Push realtime to UI
  this.gateway.sendNewMessage(conversation.id, savedMessage);

  return {
    success: true,
    message: savedMessage,
  };
}


  @ApiExcludeEndpoint()
  @Post()
  async sendMessage(
    @Body('to') to: string,
    @Body('bodyText') bodyText: string,
    @Body('businessId') businessId: string,
    @Body('mediaId') mediaId: string,
    @Body('mediaUrl') mediaUrl: string,
    @Body('mediaType') mediaType: string,
    @Body('filename') filename: string,
    @Body('senderId') senderId: string,
    @Body('payload') encryptedPayload?: string,
  ) {
    if (encryptedPayload) {
      try {
        const { decrypt } = require('../utils/crypto');
        const decrypted = decrypt(encryptedPayload);
        const data = JSON.parse(decrypted);
        to = data.to;
        bodyText = data.bodyText;
        businessId = data.businessId;
        mediaId = data.mediaId;
        mediaUrl = data.mediaUrl;
        mediaType = data.mediaType;
        filename = data.filename;
        senderId = data.senderId;
      } catch (err) {
        throw new HttpException(
          { error: 'Invalid encrypted payload' },
          HttpStatus.BAD_REQUEST,
        );
      }
    }

    if (!to) {
      throw new HttpException(
        { error: "Missing 'to' phone number" },
        HttpStatus.BAD_REQUEST,
      );
    }

    let normalized: string;

    try {
      normalized = this.normalize(to);
    } catch (err) {
      throw new HttpException(
        { error: err.message },
        HttpStatus.BAD_REQUEST,
      );
    }

    console.log('📞 OUTBOUND NORMALIZED:', normalized);

    try {
      // =====================================
      // 1️⃣ SEND MESSAGE
      // =====================================
      let waMsgId = '';

      if (mediaId) {
        waMsgId = await this.whatsAppService.sendMediaById(
          normalized,
          mediaType as any,
          mediaId, // WhatsApp ID
          bodyText || '',
          businessId,
          filename,
        );
      } else {
        waMsgId = await this.whatsAppService.sendTextMessage(
          normalized,
          bodyText,
          businessId,
        );
      }

      // =====================================
      // 2️⃣ CONVERSATION
      // =====================================
      const conversation =
        await this.conversationService.getOrCreateConversation(
          normalized,
          businessId,
        );

      // =====================================
      // 3️⃣ SAVE MESSAGE
      // =====================================
      const normalizedMediaType =
        mediaType?.startsWith('image') ? 'image' :
          mediaType?.startsWith('video') ? 'video' :
            mediaType?.startsWith('audio') ? 'audio' :
              'document';

      const savedMessage = await this.messageService.create(
        conversation.id,
        {
          content: bodyText || '',
          direction: 'OUTBOUND',


          // Use a better default or passed sender, but 'agent_123' is harmless for now if string
          senderId: senderId || 'agent_system',

          whatsappMessageId: waMsgId, // ✅ CRITICAL FIX

          mediaId: mediaId || undefined,
          mediaUrl: mediaUrl || undefined,
          mediaType: normalizedMediaType,

          // ⭐ ADD THIS
          filename: filename || mediaUrl?.split('/').pop(),
        },
      );



      // =====================================
      // 4️⃣ SOCKET PUSH
      // =====================================
      this.gateway.sendNewMessage(conversation.id, savedMessage);

      return {
        success: true,
        message: savedMessage,
      };
    } catch (err: any) {
      console.error('❌ sendWhatsapp error:', err);

      const errorMsg = err?.message || '';

      // Handle Meta Error #131009: Parameter value is not valid (Invalid Phone Number)
      if (errorMsg.includes('(#131009)') || errorMsg.includes('Parameter value is not valid')) {
        throw new HttpException(
          {
            error: 'Invalid Phone Number',
            details: 'The number you are trying to message is not valid according to WhatsApp.',
          },
          HttpStatus.BAD_REQUEST,
        );
      }

      throw new HttpException(
        {
          error: 'Internal Server Error',
          details: err?.message || 'Unknown error',
        },
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

}

