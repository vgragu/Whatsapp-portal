import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { access } from 'fs';
import { MyLogger } from 'src/modules/logger/logger.service';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { decrypt } from 'src/utils/crypto';

@Injectable()
export class GetAccountDetails {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: MyLogger,
  ) {}

  async getAccountDetails(id: string) {
    try {
      const account = await this.prisma.tenant.findFirst({
        where: { id: id },
      });
      const accountdetails = {
        id: account?.id,
        businessId: account?.businessId,
        phoneNumberId: account?.phoneNumberId,
        displayNumber: account?.displayNumber,
        accessToken: account?.accessToken ? decrypt(account?.accessToken) : '',
        webhookVerifyKey: account?.webhookVerifyKey
          ? decrypt(account.webhookVerifyKey)
          : '',
      };
      return accountdetails;
    } catch (error) {
      this.logger.error('Failed to get account details', error);
      throw new HttpException(
        error.message,
        error.status || HttpStatus.BAD_REQUEST,
      );
    }
  }
}
