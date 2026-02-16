import { Worker, Job } from 'bullmq';
import axios from 'axios';
import { ConfigService } from '@nestjs/config';
import { parseRedisUrl } from '../../utils/parseRedisUrl';
import { PrismaService } from '../prisma/prisma.service';

// Type for job data
interface BroadcastJobData {
  broadcastId: string;
  recipientId: string;
  phone: string;
  messageType: 'text' | 'image' | 'video' | 'document' | 'audio';
  messageText?: string;
  mediaUrl?: string;
  caption?: string;
}

export const startBroadcastWorker = (
  configService: ConfigService,
  prisma: PrismaService,
) => {
  const redisUrl = configService.get<string>('REDIS_URL') || '';
  const connection = parseRedisUrl(redisUrl);

  const worker = new Worker<BroadcastJobData>(
    'broadcast-queue',
    async (job: Job<BroadcastJobData>) => {
      //console.log(' Job received:', job.data);

      const { phone, messageType, messageText, mediaUrl, caption, recipientId } = job.data;

      const url = configService.get<string>('WHATSAPP_API_URL') || '';
      const token = configService.get<string>('WHATSAPP_ACCESS_TOKEN') || '';

      //  Build WhatsApp payload based on type
      const payload: any = {
        messaging_product: 'whatsapp',
        to: phone,
        type: messageType,
      };

      switch (messageType) {
        case 'text':
          payload.text = { body: messageText };
          break;
        case 'image':
          payload.image = { link: mediaUrl, caption: caption || '' };
          break;
        case 'video':
          payload.video = { link: mediaUrl, caption: caption || '' };
          break;
        case 'document':
          payload.document = { link: mediaUrl, caption: caption || '' };
          break;
        case 'audio':
          payload.audio = { link: mediaUrl };
          break;
        default:
          console.warn(` Unsupported messageType: ${messageType}`);
          return;
      }

      try {
        // Send message via WhatsApp API
        await axios.post(url, payload, {
          headers: { Authorization: `Bearer ${token}` },
        });

        console.log(` ${messageType} sent to:`, phone);

        //  Update recipient status → sent
        await prisma.broadcastRecipient.update({
          where: { id: recipientId },
          data: { status: 'sent' },
        });
      } catch (error: any) {
        console.error(` Job ${job.id} failed:`, error.message);

        //  Update recipient DB status & attempts
        const attempts = job.attemptsMade + 1;
        const failedStatus = attempts >= 3 ? 'failed' : 'pending';

        await prisma.broadcastRecipient.update({
          where: { id: recipientId },
          data: {
            status: failedStatus,
            attemptCount: attempts,
            lastError: error.message,
          },
        });

        throw error; // triggers BullMQ retry automatically
      }
    },
    {
      connection,
      //  Configure automatic retries at worker level
      // max 3 attempts, exponential backoff starting at 5s
      settings: {
        // retryProcessDelay: 5000,
      },
    },
  );

  //  Log completed jobs
  worker.on('completed', job => console.log(` Job ${job.id} done`));

  //  Log failed jobs and track DB
  worker.on('failed', async (job, err) => {
    console.error(` Job ${job?.id} failed`, err);

    if (!job) return;

    try {
      const attempts = job.attemptsMade;
      await prisma.broadcastRecipient.update({
        where: { id: job.data.recipientId },
        data: {
          attemptCount: attempts,
          status: attempts >= 3 ? 'failed' : 'pending',
          lastError: err?.message,
        },
      });
    } catch (dbError) {
      console.error('Failed to update recipient in DB', dbError);
    }
  });
};
