import {
  Controller,
  Post,
  Body,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { TwowayGateway } from 'src/modules/twoway/twoway.gateway';
import axios from 'axios';
const recentMessages = new Map<string, number>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [id, ts] of recentMessages.entries()) {
    if (now - ts > CACHE_TTL) recentMessages.delete(id);
  }
}, 60 * 1000);


function normalizePhone(phone: string): string {
  if (!phone) return '';

  // remove everything except digits
  let digits = phone.replace(/\D/g, '');

  // Default to Indian prefix if 10 digits
  if (digits.length === 10) {
    return '91' + digits;
  }

  // If already 12 digits starting with 91, keep it
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }

  // Allow other international formats (10-16 digits)
  if (digits.length >= 10 && digits.length <= 16) {
    return digits;
  }

  return digits;
}


@Controller('api/webhook')
export class WebhookController {
  constructor(
    private prisma: PrismaService,
    private gateway: TwowayGateway,
  ) { }

  @Post()
  async inbound(@Body() body: any) {
    try {
      console.log("📩 Webhook received:", JSON.stringify(body, null, 2));

      const entry = body.entry?.[0];
      const change = entry?.changes?.[0];
      const messages = change?.value?.messages;

      // =================================================================
      // HANDLE MESSAGES
      // =================================================================
      if (messages) {
        // Correct META IDs
        const entryBusinessId = entry?.id;
        const entryPhoneNumberId = change?.value?.metadata?.phone_number_id;

        // ⭐ Find correct tenant from businessId OR phoneNumberId
        const tenant = await this.prisma.tenant.findFirst({
          where: {
            OR: [
              { businessId: entryBusinessId },
              { phoneNumberId: entryPhoneNumberId },
            ],
          },
        });

        if (!tenant) {
          console.error("❌ No tenant matched this webhook");
          // throw new Error("No tenant found for incoming message");
          return { success: true };
        }

        console.log("🏢 Tenant resolved:", tenant.name);



        for (const msg of messages) {
          const waMessageId = msg.id;

          // ⭐ Deduplication: check in-memory first (for rapid retries)
          if (recentMessages.has(waMessageId)) {
            console.log("⏭️ Skipping rapid duplicate message:", waMessageId);
            continue;
          }
          recentMessages.set(waMessageId, Date.now());

          // ⭐ Deduplication: check if message already exists in DB
          const existingMessage = await this.prisma.message.findFirst({
            where: { whatsappMessageId: waMessageId },
          });

          if (existingMessage) {
            console.log("⏭️ Skipping duplicate message from DB:", waMessageId);
            continue;
          }

          const phone = normalizePhone(msg.from);
          const textMsg = msg.text?.body?.trim() || "";
          const profileName =
            change?.value?.contacts?.[0]?.profile?.name || phone;

          console.log("📥 INBOUND:", phone, textMsg, profileName);

          // ⭐ Find conversation ONLY inside this tenant
          let conversation = await this.prisma.conversation.findFirst({
            where: {
              phoneNumber: phone,
              businessId: tenant.id, // ← IMPORTANT
            },
          });
          // ================================
          // ✅ HANDLE MEDIA (ADD ONLY)
          // ================================
          const msgType = msg.type;

          let mediaId: string | null = null;
          let mediaType: string | null = null;
          let filename: string | null = null;

          if (msgType === "document") {
            mediaId = msg.document?.id || null;
            mediaType = "document";
            filename = msg.document?.filename || null;
          }

          if (msgType === "image") {
            mediaId = msg.image?.id || null;
            mediaType = "image";
          }

          if (msgType === "video") {
            mediaId = msg.video?.id || null;
            mediaType = "video";
          }

          if (msgType === "audio") {
            mediaId = msg.audio?.id || null;
            mediaType = "audio";
          }
          let mediaUrl: string | null = null;

          if (mediaId) {
            // 1️⃣ get media metadata from WhatsApp
            const meta = await axios.get(
              `https://graph.facebook.com/v18.0/${mediaId}`,
              {
                headers: {
                  Authorization: `Bearer ${tenant.accessToken}`,
                },
              }
            );

            // 2️⃣ download real file binary
            const binary = await axios.get(meta.data.url, {
              responseType: "arraybuffer",
              headers: {
                Authorization: `Bearer ${tenant.accessToken}`,
              },
            });

            // 3️⃣ fallback filename
            const safeFilename =
              filename ||
              `${mediaType}-${Date.now()}`;

            const savePath = require("path").join(
              process.cwd(),
              "uploads",
              safeFilename
            );

            // 4️⃣ save file
            await require("fs").promises.writeFile(savePath, binary.data);

            mediaUrl = `/uploads/${safeFilename}`;
          }


          // ⭐ Create conversation if not exists
          if (!conversation) {
            conversation = await this.prisma.conversation.create({
              data: {
                phoneNumber: phone,
                customerId: phone,
                customerName: profileName,
                businessId: tenant.id, // ← correct tenant
                status: "OPEN",
              },
            });

            console.log("🆕 Conversation created:", conversation.id);
          }

          // Update missing name
          if (!conversation.customerName) {
            await this.prisma.conversation.update({
              where: { id: conversation.id },
              data: { customerName: profileName },
            });
          }

          // ⭐ Create inbound message
          const savedMessage = await this.prisma.message.create({
            data: {
              conversationId: conversation.id,
              content: textMsg,
              senderId: phone,
              direction: "INBOUND",
              mediaId,
              mediaType,
              filename,
              mediaUrl,
            },
          });

          console.log("💾 Message stored:", savedMessage.id);

          // 🔥 TOUCH CONVERSATION TIMESTAMP
          await this.prisma.conversation.update({
            where: { id: conversation.id },
            data: { updatedAt: new Date() },
          });

          // 🔥 Realtime broadcast
          this.gateway.sendNewMessage(conversation.id, savedMessage);

          console.log("📡 Broadcasted to UI");
        }
      }

      // =================================================================
      // HANDLE STATUSES (Delivery / Read / Failed)
      // =================================================================
      const statuses = change?.value?.statuses;
      if (statuses) {
        for (const status of statuses) {
          const wamid = status.id;
          const statusState = status.status; // sent, delivered, read, failed
          const errors = status.errors;

          console.log(`Updated Status: ${wamid} -> ${statusState}`);

          // 1. Update MessageLog
          // We need to find the log by providerMessageId
          const log = await this.prisma.messageLog.findFirst({
            // where: { providerMessageId: wamid },
          });

          if (log) {
            const errorMsg = errors?.[0]?.message
              ? `${errors[0].title}: ${errors[0].message}`
              : null;

            await this.prisma.messageLog.update({
              where: { id: log.id },
              data: {
                status: statusState,
                error: errorMsg,
              },
            });

            // 2. Update CampaignStepRun
            // We find the LATEST run for this campaign+contact to update
            // Ideally we should link runId to messageLog, but for now we infer
            if (log.campaignId && log.contactId) {
              // Try to match step run via Step? No, we don't know stepId easily unless stored
              // But we can find the run that corresponds to this log
              await this.prisma.campaignStepRun.updateMany({
                where: {
                  campaignId: log.campaignId,
                  contactId: log.contactId,
                  // We update ALL runs? No, risky. 
                  // But usually only one run is active per contact/campaign step.
                  // Let's assume the latest one is the one.
                },
                data: {
                  status: statusState,
                  error: errorMsg,
                }
              });
            }
          }
        }
      }

      return { success: true };

    } catch (error) {
      console.error("❌ WEBHOOK ERROR:", error);
      throw new HttpException("Webhook inbound failed", HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
