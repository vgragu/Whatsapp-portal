import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { LoggerModule } from '../logger/logger.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { CampaignModule } from '../campaign/campaign.module';
import { CampaignContactsModule } from '../campaign-contacts/campaign-contacts.module';
import { CampaignStepModule } from '../campaign-step/campaign-step.module';
import { BotBuilderModule } from '../bot-builder/bot-builder.module';
import { BullModule } from '@nestjs/bullmq';
import { GroupModule } from '../group/group.module';
import { TemplateModule } from '../template/template.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';
import { TwowayModule } from '../twoway/twoway.module';
import { ConversationModule } from '../conversation/conversation.module';
import { MessageModule } from 'src/message/message.module';
import { AssignAgentModule } from 'src/assign-agent/assign-agent.module';
import { ContactsModule } from '../contacts/contacts.module';
import { BroadcastModule } from '../broadcast/broadcast.module';
import { SendWhatsappModule } from 'src/sendWhatsapp/sendWhatsapp.module';
import { AuthModule } from '../auth/auth.module';
import { TenantModule } from '../tenant/tenant.module';
import { UserModule } from 'src/users/users.module';
import { BotTriggerModule } from '../bot-trigger/bot-trigger.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { WebhookModule } from '../../webhook/webhook.module';
import { UploadModule } from '../upload/upload.module';
import { BillingModule } from '../billing/billing.module';
import { ScheduleModule } from '@nestjs/schedule';
import { GLOBAL_CONFIG } from '../../configs/global.config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(process.cwd(), '.env'),
      load: [GLOBAL_CONFIG],
    }),

    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 60,
          limit: 10,
        },
      ],
    }),

    //BullMQ global redis connection
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: async (configService: ConfigService) => {
        const redisConfig = {
          host: configService.get<string>('redis.host'),
          port: configService.get<number>('redis.port'),
          password: configService.get<string>('redis.password'),
          maxRetriesPerRequest: null,
          keepAlive: 10000,
          retryStrategy: (times: number) => {
            return Math.min(times * 50, 2000);
          },
        };
        // console.log('DEBUG: Redis Config:', JSON.stringify(redisConfig, null, 2));
        return {
          connection: redisConfig,
        };
      },
    }),

    // REQUIRED!!!
    // Register Campaign Queue globally
    BullModule.registerQueue({
      name: 'campaign-queue',
    }),

    // Already existing Broadcast queue
    BullModule.registerQueue({
      name: 'broadcast',
    }),

    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'uploads'),
      serveRoot: '/uploads',
    }),

    LoggerModule,
    PrismaModule,
    BotBuilderModule,
    BroadcastModule,
    DashboardModule,
    CampaignModule,
    // CampaignMessagesModule,
    CampaignContactsModule,
    CampaignStepModule,
    ContactsModule,
    GroupModule,
    TemplateModule,
    UploadModule,
    TwowayModule,
    ConversationModule,
    MessageModule,
    AssignAgentModule,
    SendWhatsappModule,
    WebhookModule,
    TenantModule,
    AuthModule,
    UserModule,
    BotTriggerModule,
    BillingModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule { }
