import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { parseRedisUrl } from '../../utils/parseRedisUrl';

export const createBroadcastQueue = (configService: ConfigService) => {
  const host = configService.get<string>('redis.host') || process.env.REDIS_HOST;
  const port = configService.get<number>('redis.port') || Number(process.env.REDIS_PORT);
  const password = configService.get<string>('redis.password') || process.env.REDIS_PASSWORD;

  if (!host) {
    throw new Error('Missing REDIS_HOST in environment variables');
  }

  const connection = {
    host,
    port: port || 6379,
    password,
  };

  return new Queue('broadcast-queue', { connection });
};
