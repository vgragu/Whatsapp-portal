import { Injectable } from '@nestjs/common';
import { MyLogger } from '../logger/logger.service';
@Injectable()
export class AppService {
  constructor(private readonly logger: MyLogger) {}
  getHello(): string {
    this.logger.info('app is running');
    return 'Hello World!';
  }
}
