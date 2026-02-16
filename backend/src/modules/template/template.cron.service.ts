import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { TemplateService } from './template.service';

@Injectable()
export class TemplateCronService {
  private readonly logger = new Logger(TemplateCronService.name);

  constructor(private readonly templateService: TemplateService) {}

@Cron(CronExpression.EVERY_HOUR)
async checkTemplateApprovalStatus() {
  this.logger.debug('⏰ Running Facebook template approval check...');

  try {
    const pendingTemplates = await this.templateService.getPendingTemplates();

    for (const template of pendingTemplates) {
      const status = await this.templateService.checkIfApproved(template.name,template.language,template.businessId);

      if (status === 'APPROVED') {
        await this.templateService.markAsApproved(template.id);
        this.logger.log(`✅ Template ${template.name} approved`);
      } else if (status === 'REJECTED') {
        await this.templateService.markAsRejected(template.id);
        this.logger.warn(`❌ Template ${template.name} rejected`);
      } else {
        this.logger.debug(`⌛ Template ${template.name} still pending`);
      }
    }
  } catch (error) {
    this.logger.error('Error checking templates', error.stack);
  }
}
}
