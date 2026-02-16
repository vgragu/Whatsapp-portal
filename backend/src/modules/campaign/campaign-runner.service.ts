// src/modules/campaign/campaign-runner.service.ts

import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsAppService } from '../whatsapp/whatsapp.service';
import { CampaignStep, Contact } from '@prisma/client';
import { ConversationMessageService } from './conversation-message.service';
import { CampaignQueueService } from './campaign-queue.service';

// Local helper type for template components
interface TemplateComponent {
  type: string; // HEADER | BODY | FOOTER | BUTTONS
  format?: string;
  text?: string;
  example?: {
    header_handle?: string[];
    [key: string]: any;
  };
  buttons?: Array<{
    type: string;
    text: string;
    phone_number?: string;
    url?: string;
  }>;
}

type Result = {
  success: boolean;
  providerMessageId?: string;
  error?: string;
};

@Injectable()
export class CampaignRunnerService {
  private readonly logger = new Logger(CampaignRunnerService.name);
  private readonly MAX_ATTEMPTS = 3;

  constructor(
    private readonly prisma: PrismaService,
    private readonly whatsapp: WhatsAppService,
    private readonly queue: CampaignQueueService,
    private readonly conv: ConversationMessageService,
  ) { }

  // ================================================================
  // PROCESS ONE STEP FOR ONE CONTACT
  // ================================================================
  async processStepForContact(
    campaignId: string,
    contactId: string,
    stepId: string,
    tenantId: string,
    jobId?: string,
  ) {
    const [campaign, contact, step, allSteps] = await Promise.all([
      this.prisma.campaign.findFirst({
        where: { id: campaignId, isDeleted: false },
      }),
      this.prisma.contact.findFirst({
        where: { id: contactId },
      }),
      this.prisma.campaignStep.findFirst({
        where: { id: stepId, isDeleted: false },
      }),
      this.prisma.campaignStep.findMany({
        where: { campaignId, isDeleted: false },
        orderBy: { order: 'asc' },
      }),
    ]);

    if (!campaign || !contact || !step) return;
    if (!contact.phone) return;

    // 🔍 Find ANY conversation for this contact/phone + business
    // The unique constraint is [phoneNumber, businessId], so we must respect that.
    let conversation = await this.prisma.conversation.findFirst({
      where: {
        businessId: tenantId,
        phoneNumber: contact.phone,
      },
    });

    if (!conversation) {
      try {
        conversation = await this.prisma.conversation.create({
          data: {
            customerId: contactId,
            phoneNumber: contact.phone,
            businessId: tenantId,
            status: 'OPEN',
          },
        });
      } catch (error: any) {
        // Handle race condition: if created by another process in parallel
        if (error.code === 'P2002') {
          conversation = await this.prisma.conversation.findFirstOrThrow({
            where: {
              businessId: tenantId,
              phoneNumber: contact.phone,
            },
          });
        } else {
          throw error;
        }
      }
    }

    let run = await this.prisma.campaignStepRun.findFirst({
      where: { campaignId, contactId, stepId },
      orderBy: { createdAt: 'desc' },
    });

    // Create run entry if first time
    if (!run) {
      run = await this.prisma.campaignStepRun.create({
        data: {
          campaignId,
          contactId,
          stepId,
          conversationId: conversation.id,
          status: 'pending',
          attempts: 0,
        },
      });
    }

    // ✅ Ensure conversationId is linked (if created by queue)
    if (run && !run.conversationId) {
      await this.prisma.campaignStepRun.update({
        where: { id: run.id },
        data: { conversationId: conversation.id },
      });
    }

    // Skip successful steps
    if (run.status === 'success') return;

    // Skip exhausted attempts
    if (run.attempts >= this.MAX_ATTEMPTS) return;

    // ================================================================
    // EXECUTE STEP
    // ================================================================
    let result: Result;

    try {
      result = await this.execute(step, contact, tenantId);

      if (result.success) {
        const isLastStep =
          allSteps.length > 0 &&
          allSteps[allSteps.length - 1].id === stepId;

        const payload = await this.buildConversationPayload(step, contact);

        if (payload.displayText || payload.mediaUrl) {
          await this.conv.logCampaignMessage({
            businessId: campaign.businessId,
            phone: contact.phone,
            content: payload.displayText,
            mediaUrl: payload.mediaUrl,
            mediaType: payload.mediaType,
            campaignId,
            stepId,
            isLastStep,
          });
        }

        await this.conv.closeConversationIfLastStep(
          campaign.businessId,
          contact.phone,
          isLastStep,
        );
      }
    } catch (err: any) {
      result = { success: false, error: err?.message ?? String(err) };
    }

    // ================================================================
    // UPDATE RUN
    // ================================================================
    await this.prisma.campaignStepRun.update({
      where: { id: run.id },
      data: {
        status: result.success ? 'success' : 'failed',
        attempts: run.attempts + 1,
        error: result.error || null,
      },
    });

    // ================================================================
    // LOG MESSAGE
    // ================================================================
    await this.prisma.messageLog.create({
      data: {
        campaignId,
        contactId,
        providerMessageId: result.providerMessageId || null,
        status: result.success ? 'sent' : 'failed',
        error: result.error || null,
        content: {
          type: step.type,
          text: step.type === 'message' ? step.content : undefined,
          templateId: step.type === 'template' ? step.templateId : undefined,
        },
      },
    });
  }

  // ================================================================
  // EXECUTE STEP TYPES
  // ================================================================
  private async execute(step: CampaignStep, contact: Contact, tenantId: string) {
    switch (step.type) {
      case 'message':
        return this.sendText(step, contact, tenantId);

      case 'template':
        return this.sendTemplate(step, contact, tenantId);

      default:
        return { success: false, error: 'Unknown step type' };
    }
  }

  // ================================================================
  // TEXT MESSAGE
  // ================================================================
  private async sendText(step: CampaignStep, contact: Contact, tenantId: string) {
    const text = this.fill(step.content || '', contact);
    const id = await this.whatsapp.sendTextMessage(contact.phone, text, tenantId);
    if (!id) return { success: false, error: 'Failed to send text' };

    return { success: true, providerMessageId: id };
  }

  // ================================================================
  // TEMPLATE MESSAGE
  // ================================================================
  private async sendTemplate(step: CampaignStep, contact: Contact, tenantId: string) {
    if (!step.templateId)
      return { success: false, error: 'Missing templateId' };

    const id = await this.whatsapp.sendTemplateMessageFromDB(
      tenantId,
      contact.phone,
      step.templateId,
      contact,
      (step.templateData as any[]) || undefined,
    );

    if (!id) return { success: false, error: 'Failed to send template' };

    return { success: true, providerMessageId: id };
  }

  // ================================================================
  // UTILITIES
  // ================================================================
  private fill(text: string, c: Contact) {
    return text
      .replace(/{{\s*1\s*}}/g, c.firstName || '')
      .replace(/{{\s*2\s*}}/g, c.lastName || '')
      .replace(/{{\s*3\s*}}/g, c.city || '')
      .replace(/{{\s*4\s*}}/g, c.country || '')
      .replace(/{{\s*5\s*}}/g, c.phone || '');
  }

  private cleanHTML(text = ''): string {
    return text
      .replace(/<p[^>]*>/gi, '')
      .replace(/<\/p>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  // ================================================================
  // BUILD CONVERSATION PREVIEW PAYLOAD
  // ================================================================
  private async buildConversationPayload(
    step: CampaignStep,
    contact: Contact,
  ) {
    if (step.type === 'message') {
      return {
        displayText: this.fill(step.content || '', contact),
        mediaUrl: null,
        mediaType: null,
      };
    }

    if (step.type === 'template' && step.templateId) {
      const template = await this.prisma.template.findUnique({
        where: { id: step.templateId },
      });

      if (!template) {
        return {
          displayText: 'Template sent',
          mediaUrl: null,
          mediaType: null,
        };
      }

      const components =
        (template.components as unknown as TemplateComponent[]) ?? [];

      const header = components.find((c) => c.type === 'HEADER');
      const body = components.find((c) => c.type === 'BODY');
      const footer = components.find((c) => c.type === 'FOOTER');
      const buttons = components.find((c) => c.type === 'BUTTONS');

      let textParts: string[] = [];

      if (body?.text) {
        let raw = this.fill(body.text, contact);

        let cleaned = raw
          .replace(/<p[^>]*>/gi, '')
          .replace(/<\/p>/gi, '\n')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/&nbsp;/gi, ' ')
          .replace(/\r?\n|\r/g, '\n')
          .replace(/<[^>]+>/g, '')
          .replace(/^\s*[\r\n]/gm, '')
          .replace(/\n{2,}/g, '\n')
          .trim();

        textParts.push(cleaned);
      }

      if (footer?.text) {
        const cleanedFooter = this.cleanHTML(footer.text);
        if (cleanedFooter) {
          textParts.push('');
          textParts.push(cleanedFooter);
        }
      }

      if (buttons?.buttons?.length) {
        textParts.push('');
        textParts.push('Buttons:');
        for (const b of buttons.buttons) {
          textParts.push(`• ${b.text}`);
        }
      }

      const displayText = textParts.join('\n').trim();

      let mediaUrl: string | null = null;
      let mediaType: string | null = null;

      if (header?.format && header.example?.header_handle?.[0]) {
        mediaUrl = header.example.header_handle[0];

        if (header.format === 'IMAGE') mediaType = 'image';
        else if (header.format === 'VIDEO') mediaType = 'video';
        else if (header.format === 'DOCUMENT') mediaType = 'document';
      }

      return {
        displayText: displayText || 'Template sent',
        mediaUrl,
        mediaType,
      };
    }

    return { displayText: '', mediaUrl: null, mediaType: null };
  }
}
