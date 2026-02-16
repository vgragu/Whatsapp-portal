import { Controller, Get, UseGuards, Query, Request, UnauthorizedException } from '@nestjs/common';
import { BillingService } from './billing.service';
import { PortalAuthGuard } from '../auth/portal-auth.guard';

@Controller('billing')
@UseGuards(PortalAuthGuard)
export class BillingController {
    constructor(private readonly billingService: BillingService) { }

    @Get('consumption')
    async getConsumption(@Query('tenant') tenantId: string, @Request() req: any) {
        const user = req.user;
        if (user.role !== 'ADMIN' && user.role !== 'MANAGER') {
            throw new UnauthorizedException('Only ADMIN or MANAGER can access billing data');
        }

        if (!tenantId) return { totalCost: 0, currency: 'USD', month: 'N/A' };
        return this.billingService.getMonthlyConsumption(tenantId);
    }
}
