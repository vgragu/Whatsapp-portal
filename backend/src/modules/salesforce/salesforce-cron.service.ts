import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { SalesforceService } from './salesforce.service';
import { OpportunityService } from '../opportunity/opportunity.service';

@Injectable()
export class SalesforceCronService {
    private readonly logger = new Logger(SalesforceCronService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly salesforceService: SalesforceService,
        private readonly opportunityService: OpportunityService,
    ) { }

    @Cron('0 */30 * * * *')
    async handleCron() {
        this.logger.log('Starting Salesforce 30-minute sync...');
        try {
            // 1. Fetch all users who have Salesforce config (company & country)
            const users = await this.prisma.user.findMany({
                where: {
                    company: { isEmpty: false },
                    country: { not: '' },
                },
            });

            this.logger.log(`Found ${users.length} users with Salesforce config.`);

            for (const user of users) {
                if (!user.company || user.company.length === 0 || !user.country) continue;

                try {
                    const states = user.states || [];
                    const stateStr = states.join(', ');

                    const opportunities = await this.salesforceService.fetchOpportunities({
                        email: user.email,
                        company: user.company,
                        country: user.country,
                        state: stateStr,
                        roleName: user.role,
                    });

                    if (opportunities && opportunities.length > 0) {
                        const defaultTenantId = user.tenantIds && user.tenantIds.length > 0 ? user.tenantIds[0] : '';
                        if (defaultTenantId) {
                            await this.opportunityService.upsertMany(opportunities, defaultTenantId);
                            this.logger.debug(`Synced ${opportunities.length} opportunities for user: ${user.email}`);
                        } else {
                            this.logger.warn(`User ${user.email} has no tenants, skipping opportunity sync.`);
                        }
                    }
                } catch (err) {
                    this.logger.error(`Failed to sync for user ${user.email}: ${err.message}`);
                }
            }

            this.logger.log('Salesforce 30-minute sync completed.');
        } catch (error) {
            this.logger.error(`Salesforce sync failed: ${error.message}`);
        }
    }
}
