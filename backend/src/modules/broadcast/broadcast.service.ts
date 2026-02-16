// src/modules/broadcast/broadcast.service.ts
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { GetAccountDetails } from 'src/shared/services/getAccountDetails.service';
import { TwowayGateway } from 'src/modules/twoway/twoway.gateway';
import { ConversationService } from '../conversation/conversation.service';
import { MessageService } from 'src/message/message.service';
import { MessageDirection } from '@prisma/client';

// ------------------------------------------------------------
// TYPE FOR CONTACT MERGING
// ------------------------------------------------------------
type ContactInfo = {
  id: string;
  firstName: string | null;
  lastName: string | null;
  phone: string;
  email: string | null;
  city: string | null;
  country: string | null;
};

type TemplateComponent =
  | {
    type: "header";
    parameters:
    | { type: "image"; image: { id: string } }[]
    | { type: "video"; video: { id: string } }[]
    | { type: "document"; document: { id: string } }[]
    | { type: "text"; text: string }[];
  }
  | {
    type: "body";
    parameters: { type: "text"; text: string }[];
  }
  | {
    type: "footer";
    parameters: [];
  }
  | {
    type: "button";
    sub_type?: string;
    index: number;
    parameters?: any[];
  };

@Injectable()
export class BroadcastService {
  private readonly whatsappApiUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly httpService: HttpService,
    @InjectQueue('broadcast') private readonly broadcastQueue: Queue,
    private readonly gateway: TwowayGateway,
    private readonly accountService: GetAccountDetails,
    private readonly conversationService: ConversationService,
    private readonly messageService: MessageService,
  ) {
    this.whatsappApiUrl = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  }

  // ============================================================================
  // 1) CREATE BROADCAST  (Immediate / Cron / Interval)
  // ============================================================================
  async create(createBroadcastDto: CreateBroadcastDto) {
    const {
      name,
      tenantId,
      sender,
      messageType,
      messageText,
      mediaUrl,
      caption,
      contacts,
      createdBy,
      audienceType,
      templateId,
      templateComponents,
      scheduleType,
      interval,
      cron,
    } = createBroadcastDto;

    if (!contacts || contacts.length === 0) {
      throw new BadRequestException('At least one recipient is required');
    }

    try {
      // Convert templateComponents to JSON if needed
      const templateComponentsJson: Prisma.InputJsonValue | null =
        templateComponents ? templateComponents : null;

      // Create broadcast + recipients
      const broadcast = await this.prisma.broadcast.create({
        data: {
          name,
          tenantId,
          sender,
          messageType,
          messageText,
          mediaUrl,
          caption,
          templateId,
          templateComponents: templateComponentsJson,
          createdBy,
          audienceType,
          status: 'queued',
          recipients: {
            create: contacts.map((c) => ({
              contactId: c.id,
              phone: c.phone,
              status: 'pending',
              attemptCount: 0,
            })),
          },
        },
        include: { recipients: true },
      });

      // ============================================================
      // CASE 1: IMMEDIATE BROADCAST → ONE SINGLE JOB
      // ============================================================
      if (!scheduleType || scheduleType === "none") {
        await this.broadcastQueue.add("broadcast", {
          broadcastId: broadcast.id,
          tenantId,
          recipients: broadcast.recipients,
          messageType,
          messageText,
          mediaUrl,
          caption,
        }, {
          attempts: createBroadcastDto.autoRetry ? (createBroadcastDto.retryCount || 3) : 1,
          backoff: {
            type: 'exponential',
            delay: createBroadcastDto.interval || 5000,
          },
          removeOnComplete: true,
        });

        return {
          status: "success",
          schedule: "none",
          broadcastId: broadcast.id,
          totalRecipients: broadcast.recipients.length,
        };
      }

      // ============================================================
      // CASE 2: SCHEDULED BROADCAST → ONE REPEATING JOB
      // ============================================================
      const repeatOptions: any = {};

      if (scheduleType === "interval" && interval) {
        repeatOptions.every = interval;
      }

      if (scheduleType === "cron" && cron) {
        repeatOptions.pattern = cron;
        repeatOptions.tz = createBroadcastDto.timezone || 'UTC';
      }

      const job = await this.broadcastQueue.add(
        "broadcast",   // same processor
        {
          broadcastId: broadcast.id,
          tenantId,
          recipients: broadcast.recipients,
          messageType,
          messageText,
          mediaUrl,
          caption,
          scheduleType,
        },
        {
          attempts: createBroadcastDto.autoRetry ? (createBroadcastDto.retryCount || 3) : 1,
          backoff: {
            type: 'exponential',
            delay: createBroadcastDto.interval || 5000,
          },
          repeat: repeatOptions,
        },
      );

      return {
        status: "success",
        schedule: scheduleType,
        broadcastId: broadcast.id,
        totalRecipients: broadcast.recipients.length,
        repeat: repeatOptions,
        jobId: job.id,
      };

    } catch (error: any) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid tenantId: ${tenantId}`);
      }

      throw error;
      /*throw new InternalServerErrorException(
        `Failed to create broadcast: ${error?.message}`,
      );*/
    }
  }

  /*async create(createBroadcastDto: CreateBroadcastDto) {
    const {
      name,
      sender,
      messageType,
      messageText,
      mediaUrl,
      caption,
      contacts,
      createdBy,
      audienceType,
      templateId,
      templateComponents,
      scheduleType,
      interval,
      cron,
    } = createBroadcastDto;

    if (!contacts || contacts.length === 0) {
      throw new BadRequestException('At least one recipient is required');
    }

    try {
      const templateComponentsJson: Prisma.InputJsonValue | null =
        templateComponents ? templateComponents : null;

      const broadcast = await this.prisma.broadcast.create({
        data: {
          name,
          sender,
          messageType,
          messageText,
          mediaUrl,
          caption,
          templateId,
          templateComponents: templateComponentsJson,
          createdBy,
          audienceType,
          status: 'queued',
          recipients: {
            create: contacts.map((c) => ({
              contactId: c.id,
              phone: c.phone,
              status: 'pending',
              attemptCount: 0,
            })),
          },
        },
        include: { recipients: true },
      });

      // ============================================================
      // CASE 1: IMMEDIATE BROADCAST → ONE SINGLE JOB (supports progress bar)
      // ============================================================
      if (!scheduleType || scheduleType === "none") {
        await this.broadcastQueue.add("broadcast", {
          broadcastId: broadcast.id,
          recipients: broadcast.recipients,
        });

        return {
          status: "success",
          schedule: "none",
          broadcastId: broadcast.id,
          totalRecipients: broadcast.recipients.length,
        };
      }

      // ============================================================
      // CASE 2: SCHEDULED BROADCAST (cron or interval)
      // → ONE JOB PER RECIPIENT
      // ============================================================
      const jobIds: string[] = [];

      for (const recipient of broadcast.recipients) {
        const jobOptions: any = {
          jobId: `broadcast-${broadcast.id}-${recipient.id}`,
          attempts: 3,
          backoff: {
            type: 'exponential',
            delay: 5000,
          },
          removeOnComplete: true,
        };

        // ---- Interval ----
        if (scheduleType === "interval" && interval) {
          jobOptions.repeat = { every: interval };
        }

        // ---- Cron ----
        if (scheduleType === "cron" && cron) {
          //jobOptions.repeat = { cron, limit: 1 };
          jobOptions.repeat = { cron };
        }

        const job = await this.broadcastQueue.add(
          "sendBroadcast",
          {
            broadcastId: broadcast.id,
            recipientId: recipient.id,
            phone: recipient.phone,
            messageType,
            messageText,
            mediaUrl,
            caption,
            scheduleType,
          },
          jobOptions,
        );

        jobIds.push(job.id as string);
      }

      return {
        status: "success",
        schedule: scheduleType,
        broadcastId: broadcast.id,
        totalRecipients: broadcast.recipients.length,
        jobIds,
      };

    } catch (error: any) {
      throw new InternalServerErrorException(
        `Failed to create broadcast: ${error?.message}`,
      );
    }
  }*/

  // ============================================================================
  // SEND MESSAGE TO A SINGLE RECIPIENT
  // ============================================================================
  async sendMessageToRecipient(broadcastId: string, recipientId: string, phone: string, tenantId: string) {
    const broadcast = await this.prisma.broadcast.findUnique({
      where: { id: broadcastId },
    });

    if (!broadcast) throw new NotFoundException("Broadcast not found");

    // 1️⃣ Get tenant WhatsApp credentials
    const account = await this.accountService.getAccountDetails(tenantId);

    if (!account.phoneNumberId || !account.accessToken) {
      throw new BadRequestException("Invalid tenant WhatsApp account settings");
    }

    // 1.1️⃣ Check if message already sent
    const recipient = await this.prisma.broadcastRecipient.findUnique({
      where: { id: recipientId },
    });
    if (!recipient) throw new NotFoundException("Recipient not found");
    if (["sent", "delivered", "read"].includes(recipient.status)) {
      console.log(`⏭ Skipping recipient ${recipientId} (${phone}) - already ${recipient.status}`);
      return { success: true, skipped: true };
    }

    // 2️⃣ Build WhatsApp URL dynamically
    const whatsappApiUrl = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION}/${account.phoneNumberId}/messages`;

    const payload = await this.getWhatsAppPayload(broadcast, phone);

    try {
      /*const response = await firstValueFrom(
        this.httpService.post(this.whatsappApiUrl, payload, {
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            'Content-Type': 'application/json',
          },
        }),
      );*/

      const response = await firstValueFrom(
        this.httpService.post(whatsappApiUrl, payload, {
          headers: {
            Authorization: `Bearer ${account.accessToken}`,
            'Content-Type': 'application/json',
          },
        }),
      );

      await this.prisma.broadcastRecipient.update({
        where: { id: recipientId },
        data: {
          status: 'sent',
          messageId: response.data.messages?.[0]?.id || null,
        },
      });


      // ======================================================
      // 4️⃣ GET OR CREATE CONVERSATION
      // ======================================================
      const conversation = await this.conversationService.getOrCreateConversation(
        phone,
        tenantId,
      );
      console.log('📌 Outbound using conversation:', conversation.id);

      // ======================================================
      //  Determine Outbound Message Content (FIXED)
      // ======================================================

      let bodyText = "";
      let mediaUrl: string | null = null;
      let mediaType: string | null = null;

      switch (payload.type) {

        case "text":
          bodyText = payload.text?.body || "";
          break;

        case "image":
          mediaType = "image";
          mediaUrl = payload.image?.link || null;
          bodyText = payload.image?.caption || "";
          break;

        case "video":
          mediaType = "video";
          mediaUrl = payload.video?.link || null;
          bodyText = payload.video?.caption || "";
          break;

        case "document":
          mediaType = "document";
          mediaUrl = payload.document?.link || null;
          bodyText = payload.document?.caption || "";
          break;

        case "template": {
          let components: any[] = [];
          if (typeof broadcast.templateComponents === "string") {
            try {
              components = JSON.parse(broadcast.templateComponents);
            } catch (e) {
              components = [];
            }
          } else if (Array.isArray(broadcast.templateComponents)) {
            components = broadcast.templateComponents as any[];
          }
          bodyText = this.renderWhatsAppTemplate(components);
          break;
        }
      }

      // ======================================================
      // 8️⃣ SAVE OUTBOUND MESSAGE (DB)
      // ======================================================
      const savedMessage = await this.messageService.create(conversation.id, {
        content: bodyText,
        direction: MessageDirection.OUTBOUND,
        senderId: undefined, // System outbound
        mediaUrl: mediaUrl || undefined,
        mediaType: mediaType || undefined,
        whatsappMessageId: response.data.messages?.[0]?.id || undefined,
      });

      // ---------------------------
      // 9️⃣ Emit WebSocket for Realtime UI
      // ---------------------------
      this.gateway.sendNewMessage(conversation.id, savedMessage);

      return { success: true };

    } catch (error: any) {
      await this.prisma.broadcastRecipient.update({
        where: { id: recipientId },
        data: {
          status: 'failed',
          lastError: error?.message,
          attemptCount: { increment: 1 },
        },
      });

      return { success: false, error: error?.message };
    }
  }

  // ✅  Normalizer function
  private normalize(phone: string): string {
    if (!phone) return '';

    phone = phone.replace(/\D/g, '');

    if (phone.startsWith('91') && phone.length > 10) {
      phone = phone.substring(2);
    }

    return phone.slice(-10);
  }

  // 
  private renderWhatsAppTemplate(components: any[]): string {
    let html = `
        <!-- TEMPLATE MESSAGE -->
        <div class="flex justify-end">
          <div class="bg-[#d9fdd3] rounded-lg max-w-[75%] shadow-md overflow-hidden">
    `;

    // -----------------------------------
    // Render Template Components
    // -----------------------------------
    components.forEach((c: any) => {

      // HEADER
      if (c.type === "HEADER") {

        // ---------- IMAGE ----------
        if (c.format === "IMAGE" && c.example?.header_handle?.[0]) {
          html += `
            <img 
              src="${c.example.header_handle[0]}" 
              class="w-full rounded-t-lg"
              alt="header-image"
            />
          `;
        }

        // ---------- VIDEO ----------
        else if (c.format === "VIDEO" && c.example?.header_handle?.[0]) {
          html += `
            <video 
              src="${c.example.header_handle[0]}" 
              controls 
              class="w-full rounded-t-lg"
            ></video>
          `;
        }

        // ---------- DOCUMENT (PDF, DOC, etc.) ----------
        else if (c.format === "DOCUMENT" && c.example?.header_handle?.[0]) {
          const fileUrl = c.example.header_handle[0];
          const fileName = fileUrl.split("/").pop() || "Document";

          html += `
            <div class="bg-white px-3 py-2 border-b border-gray-300">
              <a href="${fileUrl}" target="_blank" class="text-blue-600 underline">
                📄 ${fileName}
              </a>
            </div>
          `;
        }

        // ---------- TEXT HEADER ----------
        else if (c.format === "TEXT") {
          html += `
            <div class="p-2 font-semibold text-gray-900">
              ${c.text || ""}
            </div>
          `;
        }
      }

      // BODY
      if (c.type === "BODY") {
        html += `<div class="p-2 text-gray-900 whitespace-pre-wrap">${c.text || ""}</div>`;
      }

      // FOOTER
      if (c.type === "FOOTER") {
        html += `<div class="px-2 pb-2 text-xs text-gray-600">${c.text || ""}</div>`;
      }

      // BUTTONS
      if (c.type === "BUTTONS" && Array.isArray(c.buttons)) {
        html += `<div class="border-t border-gray-300">`;
        c.buttons.forEach((b: any) => {
          html += `
            <button class="block w-full text-left px-3 py-2 text-green-700 font-medium hover:bg-[#f2f2f2]">
              ${b.text}
            </button>`;
        });
        html += `</div>`;
      }
    });

    // -----------------------------------
    // Close TEMPLATE + CHAT + INPUT UI
    // -----------------------------------
    html += `
      </div>
    </div>`;

    return html;
  }

  // ============================================================================
  // PAYLOAD BUILDER (unchanged)
  // ============================================================================
  /*private getWhatsAppPayload(broadcast: any, phone: string) {

    let templateComponents = "";

    if (broadcast.messageType === "template") {
      try {
        templateComponents = broadcast.templateComponents || [];
      } catch (error) {
        console.error("Invalid templateComponents JSON", error);
      }
    }
      return {
      messaging_product: 'whatsapp',
      to: phone,

      type:
        broadcast.messageType === "free-text"
          ? "text"
          : broadcast.messageType,

      text: broadcast.messageText
        ? { body: broadcast.messageText }
        : undefined,

      image: broadcast.messageType === "image"
        ? { link: broadcast.mediaUrl, caption: broadcast.caption }
        : undefined,

      video: broadcast.messageType === "video"
        ? { link: broadcast.mediaUrl, caption: broadcast.caption }
        : undefined,

      audio: broadcast.messageType === "audio"
        ? { link: broadcast.mediaUrl }
        : undefined,

      document: broadcast.messageType === "document"
        ? { link: broadcast.mediaUrl, caption: broadcast.caption }
        : undefined,

      template: broadcast.messageType === "template"
        ? {
            name: broadcast.templateId,
            language: { code: "en" },
            components: templateComponents || [],
          }
        : undefined,
    };
  }*/

  private async getWhatsAppPayload(broadcast: any, phone: string) {

    let templateComponents: TemplateComponent[] = [];

    if (broadcast.messageType === "template") {

      templateComponents = await this.convertTemplateComponents(
        broadcast.templateComponents || [],
        phone,
        broadcast.templateId
      );
    }

    return {
      messaging_product: 'whatsapp',
      to: phone,

      type:
        broadcast.messageType === "free-text"
          ? "text"
          : broadcast.messageType,

      text: broadcast.messageText
        ? { body: broadcast.messageText }
        : undefined,

      image: broadcast.messageType === "image"
        ? { link: broadcast.mediaUrl, caption: broadcast.caption }
        : undefined,

      video: broadcast.messageType === "video"
        ? { link: broadcast.mediaUrl, caption: broadcast.caption }
        : undefined,

      audio: broadcast.messageType === "audio"
        ? { link: broadcast.mediaUrl }
        : undefined,

      document: broadcast.messageType === "document"
        ? { link: broadcast.mediaUrl, caption: broadcast.caption }
        : undefined,

      template: broadcast.messageType === "template"
        ? {
          name: broadcast.templateId,
          language: { code: "en_US" },
          components: templateComponents,
        }
        : undefined,
    };
  }

  //private convertTemplateComponents(dbComponents: any[]): TemplateComponent[] {
  private async convertTemplateComponents(
    dbComponents: any[],
    phone: string,
    templateId?: string
  ): Promise<TemplateComponent[]> {

    const contact = await this.prisma.contact.findFirst({
      where: { phone },
    });
    const contactName = contact?.firstName || contact?.lastName || "";
    const result: TemplateComponent[] = [];

    for (const comp of dbComponents) {
      const type = comp.type?.toLowerCase();

      // HEADER (auto-detect)
      if (type === "header") {
        const format = comp.format?.toLowerCase();
        const value = comp.example?.header_handle?.[0];
        if (!value) continue;

        if (format === "image") {
          const TemplateDB = await this.prisma.template.findFirst({
            where: { name: templateId },
          });

          const mediaId = TemplateDB?.sendMediaId ?? "3248988898598130";
          result.push({
            type: "header",
            parameters: [{ type: "image", image: { id: mediaId } }],
          });
        }

        if (format === "video") {
          const TemplateDB = await this.prisma.template.findFirst({
            where: { name: templateId },
          });

          const mediaId = TemplateDB?.sendMediaId ?? "1814511049185269";
          result.push({
            type: "header",
            parameters: [{ type: "video", video: { id: mediaId } }],
          });
        }

        if (format === "document") {
          const TemplateDB = await this.prisma.template.findFirst({
            where: { name: templateId },
          });

          const mediaId = TemplateDB?.sendMediaId ?? "865796242657896";
          result.push({
            type: "header",
            //parameters: [{ type: "document", document: { id: value } }],
            parameters: [{ type: "document", document: { id: mediaId } }],
          });
        }

        if (format === "text") {
          result.push({
            type: "header",
            parameters: [{ type: "text", text: value }],
          });
        }
      }

      // BODY (multiple variables)
      if (type === "body") {
        const exampleList: string[] = comp.example?.body_text?.[0] || [];

        const params: { type: "text"; text: string }[] = [];

        for (const text of exampleList) {
          params.push({
            type: "text",
            //text,
            text: contact?.firstName || "",
          });
        }

        result.push({
          type: "body",
          parameters: params,
        });
      }
      /* ============================================================
        BODY (VARIABLES)
      ============================================================ */
      /*if (type === "body") {
        const exampleList: string[] = comp.example?.body_text?.[0] || [];

        // Force literal type "text" so TypeScript matches TemplateComponent definition
        const params: { type: "text"; text: string }[] = exampleList.map(
          (exampleValue: string) => ({
            type: "text" as const,
            text: String(contactName || exampleValue || ""),
          })
        );

        result.push({
          type: "body",
          parameters: params,
        });
      }*/

      // FOOTER
      if (type === "footer") {
        result.push({
          type: "footer",
          parameters: [],
        });
      }

      // BUTTONS
      if (type === "button") {
        const buttons: any[] = comp.buttons || [];

        buttons.forEach((btn: any, index: number) => {
          if (btn.type === "URL") {
            result.push({
              type: "button",
              sub_type: "url",
              index,
              parameters: [{ type: "text", text: btn.example || "" }],
            });
          }

          if (btn.type === "QUICK_REPLY") {
            result.push({
              type: "button",
              sub_type: "quick_reply",
              index,
            });
          }

          if (btn.type === "PHONE_NUMBER") {
            result.push({
              type: "button",
              sub_type: "phone_number",
              index,
              parameters: [{ type: "text", text: btn.phone_number }],
            });
          }
        });
      }
    }

    return result;
  }

  // ---------------------------------------------------------------------
  // 3) FIND ALL BROADCASTS
  // ---------------------------------------------------------------------
  async findAll(tenantId?: string, page: number = 1, limit: number = 10) {
    try {
      // Ensure page & limit are valid
      const skip = (page - 1) * limit;

      // ✅ Step 2: Logical existence check
      if (tenantId) {
        const tenantCount = await this.prisma.broadcast.count({
          where: { tenantId },
        });

        // Optional: you might NOT want to error out if count is 0,
        // just return an empty list. But keeping original logic if needed.
        /*if (tenantCount === 0) {
          throw new BadRequestException(`Invalid tenantId: ${tenantId}`);
        }*/
      }

      const where = tenantId ? { tenantId } : {};

      const [total, data] = await Promise.all([
        this.prisma.broadcast.count({ where }),
        this.prisma.broadcast.findMany({
          where,
          include: { recipients: true },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
      ]);

      const totalPages = Math.ceil(total / limit) || 1;

      return {
        data,
        meta: {
          total,
          page,
          limit,
          totalPages,
        },
      };

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid tenantId: ${tenantId}`);
      }

      throw error;
    }
  }

  // ---------------------------------------------------------------------
  // 4) FIND ONE BROADCAST
  // ---------------------------------------------------------------------
  async findOne(id: string, tenantId: string) {
    try {
      // ✅ Step 2: Logical existence check
      if (tenantId) {
        const count = await this.prisma.broadcast.count({
          where: { tenantId },
        });

        if (count === 0) {
          throw new BadRequestException(`Invalid tenantId: ${tenantId}`);
        }
      }

      // ✅ Step 3: Safe query
      const data = await this.prisma.broadcast.findUnique({
        where: { id, tenantId },
        include: { recipients: true },
      });

      if (!data) {
        throw new NotFoundException('Broadcast not found');
      }

      // ✅ 4. Ensure broadcast belongs to tenant
      if (tenantId && data.tenantId !== tenantId) {
        throw new NotFoundException('Broadcast not found');
      }

      return data;

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid Broadcast and Invalid tenantId: ${tenantId}`);
      }

      throw error;
    }

  }

  // ---------------------------------------------------------------------
  // 5) UPDATE BROADCAST
  // ---------------------------------------------------------------------
  async updateStatus(id: string, status: string) {
    return this.prisma.broadcast.update({
      where: { id },
      data: { status },
    });
  }

  async update(id: string, updateBroadcastDto: any) {
    // 1️⃣ Update your broadcast DB row (NO deleting anything)
    const updated = await this.prisma.broadcast.update({
      where: { id },
      data: updateBroadcastDto,
    });

    // 2️⃣ Create a NEW repeat job — keep previous jobs running
    if (updateBroadcastDto.interval) {
      const interval = updateBroadcastDto.interval;

      // UNIQUE jobId → REQUIRED so BullMQ allows many repeat jobs
      const uniqueJobId = `broadcast_${id}_${Date.now()}_${Math.random()}`;

      await this.broadcastQueue.add(
        'broadcast', // job name
        {
          broadcastId: id,
          interval: interval,
        },
        {
          jobId: uniqueJobId,   // unique → multiple schedules allowed
          repeat: {
            every: interval,   // repeatOptions.every = interval
          },
        }
      );

      console.log('🔥 New repeat job created:', uniqueJobId);
    }

    // CRON support
    if (updateBroadcastDto.cron) {
      const cron = updateBroadcastDto.cron;
      const id2 = `broadcast_${id}_${Date.now()}_${Math.random()}`;

      await this.broadcastQueue.add(
        "broadcast",
        { broadcastId: id, cron },
        {
          jobId: id2,
          repeat: {
            pattern: cron,
            tz: updateBroadcastDto.timezone || 'UTC'
          },
        }
      );
      console.log("🕒 New CRON job created:", id2);
    }

    return updated;
  }

  // ---------------------------------------------------------------------
  // 6) DELETE BROADCAST
  // ---------------------------------------------------------------------
  async remove(id: string) {
    return this.prisma.broadcast.delete({ where: { id } });
  }

  // ---------------------------------------------------------------------
  // 7) CLEAR PENDING JOBS
  // ---------------------------------------------------------------------
  async clearPendingJobs(scheduleType?: string) {
    let removed = 0;

    const jobs = await this.broadcastQueue.getJobs(["waiting", "delayed", "paused"]);
    for (const job of jobs) {
      if (!scheduleType || job.data?.scheduleType === scheduleType) {
        await job.remove();
        removed++;
      }
    }

    return { removed };
  }

  // ---------------------------------------------------------------------
  // 8) CLEAR JOBS BY BROADCAST
  // ---------------------------------------------------------------------
  async clearJobsByBroadcastId(broadcastId: string) {

    try {
      // ✅ Step 2: Logical existence check
      if (broadcastId) {
        const count = await this.prisma.broadcast.count({
          where: { id: broadcastId },
        });

        if (count === 0) {
          throw new BadRequestException(`Invalid broadcastId: ${broadcastId}`);
        }
      }

      // ✅ Step 3: Safe query
      let removed = 0;

      const jobs = await this.broadcastQueue.getJobs(["waiting", "delayed"]);
      for (const job of jobs) {
        if (job.data?.broadcastId === broadcastId) {
          await job.remove();
          removed++;
        }
      }

      return { removed, success: true, message: `Removed broadcastId: ${broadcastId}` };

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid broadcastId: ${broadcastId}`);
      }

      throw error;
    }

  }

  // ---------------------------------------------------------------------
  // 9) STATS FOR DASHBOARD
  // ---------------------------------------------------------------------
  async getBroadcastStats(broadcastId: string) {

    try {
      // ✅ Step 2: Logical existence check
      if (broadcastId) {
        const count = await this.prisma.broadcastRecipient.count({
          where: { broadcastId },
        });

        if (count === 0) {
          throw new BadRequestException(`Invalid broadcastId: ${broadcastId}`);
        }
      }

      // ✅ Step 3: Safe query
      const total = await this.prisma.broadcastRecipient.count({
        where: { broadcastId },
      });

      const sent = await this.prisma.broadcastRecipient.count({
        where: { broadcastId, status: 'sent' },
      });

      const failed = await this.prisma.broadcastRecipient.count({
        where: { broadcastId, status: 'failed' },
      });

      return { total, sent, failed };

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid broadcastRecipient: ${broadcastId}`);
      }

      throw error;
    }

  }

  // ---------------------------------------------------------------------
  // 10) WHATSAPP WEBHOOK
  // ---------------------------------------------------------------------
  async handleWebhook(payload: any) {
    const statusObj = payload?.statuses?.[0];
    if (!statusObj) return { success: false };

    const messageId = statusObj.id;
    const status = statusObj.status;

    if (!messageId) return { success: false };

    await this.prisma.broadcastRecipient.updateMany({
      where: { messageId },
      data: { status },
    });

    return { success: true };
  }

  // ---------------------------------------------------------------------
  // DRAFTS
  // ---------------------------------------------------------------------

  // Save a draft (you said this is already working – keep that)
  async saveDraft(dto: any) {
    try {
      // ✅ Step 2: Logical existence check
      /*if (dto.tenantId) {
        const count = await this.prisma.broadcastDraft.count({
          where: { tenantId: dto.tenantId },
        });
  
        if (count === 0) {
          throw new BadRequestException(`Invalid tenantId: ${dto.tenantId}`);
        }
      }*/

      if (!dto.name) {
        throw new BadRequestException(`Invalid Name`);
      }
      if (!dto.tenantId) {
        throw new BadRequestException(`Invalid tenantId`);
      }

      // ✅ Step 3: Safe query
      /*return this.prisma.broadcastDraft.create({
        data: {
          name: dto.name || 'Untitled Draft',
          tenantId: dto.tenantId,
          payload: dto.payload ?? dto,  // depends how you send it from frontend
          createdBy: dto.createdBy || 'system',
        },
      });*/

      const draft = await this.prisma.broadcastDraft.create({
        data: {
          name: dto.name || 'Untitled Draft',
          tenantId: dto.tenantId,
          payload: dto.payload ?? dto, // depends on frontend
          createdBy: dto.createdBy || 'system',
        },
      });

      // ✅ Return success message + created data
      return {
        success: true,
        message: 'Draft created successfully',
        data: draft,
      };

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid tenantId: ${dto.tenantId}`);
      }

      throw error;
    }
  }

  // List all drafts → used by GET /broadcasts/drafts
  async findAllDrafts(tenantId: string, page: number = 1, limit: number = 10) {
    try {
      page = Math.max(1, Number(page));
      limit = Math.max(1, Number(limit));

      const skip = (page - 1) * limit;
      // ✅ Step 2: Logical existence check
      if (tenantId) {
        const count = await this.prisma.broadcast.count({
          where: { tenantId },
        });

        if (count === 0) {
          throw new BadRequestException(`Invalid tenantId: ${tenantId}`);
        }
      }

      // ✅ Total drafts count
      const totalCount = await this.prisma.broadcastDraft.count({
        where: { tenantId },
      });

      const totalPages = Math.ceil(totalCount / limit);

      // ✅ Step 3: Safe query
      /*return this.prisma.broadcastDraft.findMany({
        where :{tenantId:tenantId},   
        orderBy: { createdAt: 'desc' },
      });*/

      // ✅ Paginated data
      const data = await this.prisma.broadcastDraft.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      });

      // ✅ Response format expected by frontend
      return {
        data,
        meta: {
          page,
          limit,
          totalCount,
          totalPages,
        },
      };

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid tenantId: ${tenantId}`);
      }

      throw error;
    }

  }

  // Get a single draft → used by GET /broadcasts/drafts/:id
  async findDraftById(id: string) {
    try {
      // ✅ Step 2: Logical existence check
      if (id) {
        const count = await this.prisma.broadcastDraft.count({
          where: { id },
        });

        if (count === 0) {
          throw new BadRequestException(`Invalid draft ID: ${id}`);
        }
      }

      // ✅ Step 3: Safe query
      return this.prisma.broadcastDraft.findUnique({
        where: { id },
      });

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid draft ID: ${id}`);
      }

      throw error;
    }

  }

  async deleteDraft(id: string) {
    try {
      // ✅ Step 2: Logical existence check
      if (id) {
        const count = await this.prisma.broadcastDraft.count({
          where: { id },
        });

        if (count === 0) {
          throw new BadRequestException(`Invalid draft ID: ${id}`);
        }
      }

      // ✅ Step 3: Safe query
      /*return this.prisma.broadcastDraft.delete({
        where: { id }
      });*/
      const draft = await this.prisma.broadcastDraft.findUnique({
        where: { id },
      });

      if (!draft) {
        throw new NotFoundException('Draft not found');
      }

      // ✅ Delete draft
      await this.prisma.broadcastDraft.delete({
        where: { id },
      });

      // ✅ Return custom success message
      return {
        success: true,
        message: 'Draft deleted successfully',
        id,
      };

    } catch (error) {
      // ✅ Step 4: Prisma error sanitizer (CRITICAL)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2023'
      ) {
        throw new BadRequestException(`Invalid draft ID: ${id}`);
      }

      throw error;
    }

  }

  async updateDraft(id: string, data: any) {
    try {
      const existing = await this.prisma.broadcastDraft.findUnique({
        where: { id },
      });

      if (!existing) {
        throw new NotFoundException(`Draft with ID ${id} not found`);
      }

      const updated = await this.prisma.broadcastDraft.update({
        where: { id },
        data: {
          name: data.name,
          tenantId: data.tenantId,
          createdBy: data.createdBy,
          payload: data.payload,
        },
      });

      return {
        message: "Draft updated successfully",
        id: updated.id,
        draft: updated,
      };
    } catch (err) {
      console.error("Draft update failed:", err);
      throw new BadRequestException("Failed to update draft");
    }
  }

  // ------------------------------------------------------------
  // MAIN FUNCTION
  // ------------------------------------------------------------
  async getBroadcastContacts(
    broadcastId: string,
    page = 1,
    limit = 20,
    search = "",
    status = ""
  ) {
    const skip = (page - 1) * limit;

    // --------------------------
    // WHERE CONDITIONS
    // --------------------------
    const where: any = {
      broadcastId,
      status: status || undefined,
      OR: search
        ? [
          { phone: { contains: search, mode: "insensitive" } },
        ]
        : undefined,
    };

    // --------------------------
    // 1) Fetch RAW recipients
    // --------------------------
    const rawRecipients = await this.prisma.broadcastRecipient.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        contactId: true,
        phone: true,
        status: true,
        attemptCount: true,
        lastError: true,
        createdAt: true,
      },
    });

    // --------------------------
    // 2) Extract valid ObjectId contactIds
    // --------------------------
    const validContactIds = rawRecipients
      .map((r) => r.contactId)
      .filter(
        (id): id is string =>
          typeof id === "string" &&
          id.length === 24 &&
          /^[0-9a-fA-F]+$/.test(id)
      );

    // Also collect phones for fallback matching
    const phones = rawRecipients.map((r) => r.phone);

    // ----------------------------------------------------
    // 3) Fetch contacts by ID (only valid ObjectId strings)
    // ----------------------------------------------------
    let contactsById: ContactInfo[] = [];

    if (validContactIds.length > 0) {
      contactsById = (await this.prisma.contact.findMany({
        where: { id: { in: validContactIds } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
          email: true,
          city: true,
          country: true,
        },
      })) as ContactInfo[];
    }

    // ----------------------------------------------------
    // 4) Fetch contacts by PHONE fallback
    // ----------------------------------------------------
    const contactsByPhone: ContactInfo[] = (await this.prisma.contact.findMany({
      where: { phone: { in: phones } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phone: true,
        email: true,
        city: true,
        country: true,
      },
    })) as ContactInfo[];

    // ----------------------------------------------------
    // 5) Merge both lists into single unique array
    // ----------------------------------------------------
    const allContacts: ContactInfo[] = [...contactsById];

    contactsByPhone.forEach((c) => {
      if (!allContacts.find((x) => x.id === c.id)) {
        allContacts.push(c);
      }
    });

    // ----------------------------------------------------
    // 6) Attach contact info to recipients
    // ----------------------------------------------------
    const merged = rawRecipients.map((r) => {
      const contact =
        allContacts.find((c) => c.id === r.contactId) ||
        allContacts.find((c) => c.phone === r.phone) ||
        null;

      return { ...r, contact };
    });

    // ----------------------------------------------------
    // 7) Search by NAME (in-memory only)
    // ----------------------------------------------------
    const filtered = merged.filter((r) => {
      if (!search) return true;

      const name =
        `${r.contact?.firstName ?? ""} ${r.contact?.lastName ?? ""}`.toLowerCase();

      return (
        name.includes(search.toLowerCase()) ||
        r.phone.includes(search)
      );
    });

    // ----------------------------------------------------
    // 8) Return paginated result
    // ----------------------------------------------------
    const totalItems = filtered.length;

    return {
      items: filtered,
      totalItems,
      totalPages: Math.ceil(totalItems / limit),
      page,
      limit,
    };
  }

  async bulkRetryRecipients(ids: string[]) {
    for (const id of ids) {
      await this.prisma.broadcastRecipient.update({
        where: { id },
        data: {
          status: "pending",
          attemptCount: { increment: 1 },
          lastError: null,
        },
      });

      // Trigger the retry workflow (your existing queue logic)
      // Example: await this.queue.add("send", { recipientId: id });
    }

    return { success: true };
  }

  async retryRecipient(recipientId: string) {
    const recipient = await this.prisma.broadcastRecipient.findUnique({
      where: { id: recipientId },
    });

    if (!recipient) {
      throw new NotFoundException("Recipient not found");
    }

    await this.broadcastQueue.add("retryRecipient", {
      recipientId,
      broadcastId: recipient.broadcastId,
      phone: recipient.phone,
    });

    // Increase attempt count
    await this.prisma.broadcastRecipient.update({
      where: { id: recipientId },
      data: { attemptCount: recipient.attemptCount + 1 },
    });

    return { message: "Retry triggered", recipientId };
  }

}
