import { Controller, Get, Query, UseGuards, Request } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { PortalAuthGuard } from '../auth/portal-auth.guard';

@Controller('dashboard')
@UseGuards(PortalAuthGuard)
export class DashboardController {
    constructor(private readonly dashboardService: DashboardService) { }

    @Get('stats')
    async getStats(@Query('tenant') tenant: string) {
        if (!tenant) return null;
        return this.dashboardService.getOverviewStats(tenant);
    }

    @Get('trends')
    async getTrends(@Query('tenant') tenant: string, @Query('days') days: string) {
        if (!tenant) return [];
        const daysNum = days ? parseInt(days, 10) : 90;
        return this.dashboardService.getMessageTrends(tenant, daysNum);
    }
}
