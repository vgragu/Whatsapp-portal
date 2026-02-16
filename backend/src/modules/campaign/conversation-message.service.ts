// src/modules/campaign/conversation-message.service.ts

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ConversationMessageService {
  private readonly logger = new Logger(ConversationMessageService.name);

  constructor(private readonly prisma: PrismaService) {}

  // ================================================================
  // LOG CAMPAIGN MESSAGE INTO CONVERSATION
  // ================================================================
  async logCampaignMessage(params: {
    businessId: string;
    phone: string;
    
    content: string;
    mediaUrl?: string | null;
    mediaType?: string | null;
    campaignId?: string;
    stepId?: string;
    isLastStep?: boolean;
  }) {
    const { businessId, phone, content, mediaUrl, mediaType } = params;

    try {
      // Find or create conversation
      let conv = await this.prisma.conversation.findFirst({
        where: { customerId: phone, businessId, status: 'OPEN' },
      });

      if (!conv) {
        conv = await this.prisma.conversation.create({
          data: {
            customerId: phone,
            customerName: phone,
            phoneNumber: phone,
            businessId,
            status: 'OPEN',
          },
        });
      }

      // Store message
      await this.prisma.message.create({
        data: {
          conversationId: conv.id,
          content,
          direction: 'OUTBOUND',
          senderId: phone,
          mediaUrl: mediaUrl ?? null,
          mediaType: mediaType ?? null,
        },
      });

      this.logger.log(`💬 Campaign message stored → ${phone}`);
    } catch (err: any) {
      this.logger.error(`❌ Conversation log failed: ${err?.message}`);
    }
  }

  // ================================================================
  // AUTO CLOSE CONVERSATION AFTER FINAL STEP
  // ================================================================
  async closeConversationIfLastStep(
    businessId: string,
    phone: string,
    isLastStep: boolean,
  ) {
    if (!isLastStep) return;

    const conv = await this.prisma.conversation.findFirst({
      where: { businessId, phoneNumber: phone },
    });

    if (!conv) return;

    await this.prisma.conversation.update({
      where: { id: conv.id },
      data: { status: 'CLOSED' },
    });

    this.logger.log(`✔ Conversation auto-closed → ${phone}`);
  }
}
