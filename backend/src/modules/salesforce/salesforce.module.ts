import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { SalesforceService } from './salesforce.service';
import { SalesforceCronService } from './salesforce-cron.service';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../prisma/prisma.module';
import { OpportunityModule } from '../opportunity/opportunity.module';

@Module({
    imports: [HttpModule, ConfigModule, PrismaModule, OpportunityModule],
    providers: [SalesforceService, SalesforceCronService],
    exports: [SalesforceService],
})
export class SalesforceModule { }
