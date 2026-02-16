import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { GetAccountDetails } from '../../shared/services/getAccountDetails.service';
import { MyLogger } from '../logger/logger.service';

@Module({
  imports: [PrismaModule],
  controllers: [UploadController],
   providers: [GetAccountDetails, MyLogger],
})
export class UploadModule {}
