import { Module } from '@nestjs/common';
import { TemplateService } from './template.service';
import { TemplateController } from './template.controller';
import { PrismaModule } from '../prisma/prisma.module'; // adjust path as needed
import { TemplateCronService } from './template.cron.service';
import { GetAccountDetails } from '../../shared/services/getAccountDetails.service'
import { MyLogger } from '../logger/logger.service';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [PrismaModule, JwtModule.register({})],  // <-- add this
  controllers: [TemplateController],
  providers: [TemplateCronService, TemplateService, GetAccountDetails, MyLogger],
})
export class TemplateModule { }
