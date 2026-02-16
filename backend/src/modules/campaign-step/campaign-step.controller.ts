import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';

import { CampaignStepService } from './campaign-step.service';
import { CreateCampaignStepDto } from './dto/create-campaign-step.dto';
import { UpdateCampaignStepDto } from './dto/update-campaign-step.dto';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

//@ApiExcludeController()
@ApiTags('Campaign Steps')
@UseGuards(PortalAuthGuard)
@Controller('campaign-steps')
export class CampaignStepController {
  constructor(
    private readonly campaignStepService: CampaignStepService,
  ) {}

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Post()
  @ApiOperation({ summary: 'Create a new campaign step' })
  @ApiBody({ type: CreateCampaignStepDto })
  @ApiResponse({ status: 201, description: 'Step created successfully' })
  create(@Body() dto: CreateCampaignStepDto) {
    return this.campaignStepService.create(dto);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Get()
  findAll() {
    return this.campaignStepService.findAll();
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Get('campaign/:campaignId')
  @ApiParam({ name: 'campaignId' })
  findByCampaign(@Param('campaignId') campaignId: string) {
    return this.campaignStepService.findByCampaign(campaignId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Get('tenant/:tenantId')
  @ApiParam({ name: 'tenantId' })
  findByTenant(@Param('tenantId') tenantId: string) {
    return this.campaignStepService.findByTenant(tenantId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Get(':id')
  @ApiParam({ name: 'id' })
  findOne(@Param('id') id: string) {
    return this.campaignStepService.findOne(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Patch(':id')
  @ApiParam({ name: 'id' })
  @ApiBody({ type: UpdateCampaignStepDto })
  update(@Param('id') id: string, @Body() dto: UpdateCampaignStepDto) {
    return this.campaignStepService.update(id, dto);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Delete(':id')
  @ApiParam({ name: 'id' })
  remove(@Param('id') id: string) {
    return this.campaignStepService.remove(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Delete('campaign/:campaignId/all')
  @ApiParam({ name: 'campaignId' })
  removeByCampaign(@Param('campaignId') campaignId: string) {
    return this.campaignStepService.removeByCampaign(campaignId);
  }
}
