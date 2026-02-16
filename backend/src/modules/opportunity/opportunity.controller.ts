import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { OpportunityService } from './opportunity.service';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/roles.enum';

@Controller('opportunities')
@UseGuards(PortalAuthGuard, RolesGuard)
export class OpportunityController {
    constructor(private readonly opportunityService: OpportunityService) { }

    @Get()
    @Roles(Role.ADMIN, Role.MANAGER, Role.PRESALES, Role.SALES)
    async findAll(@Req() req) {
        const userRole = req.user.role;
        // We can filter by tenant if needed, but the current schema has tenantId as optional
        // and the request user should have a tenantId from the token.
        return this.opportunityService.findAll(userRole);
    }
}
