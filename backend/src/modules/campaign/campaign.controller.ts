import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Query,
  BadRequestException,
  NotFoundException,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiOperation,
  ApiBody,
  ApiParam,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';

import { CampaignsService } from './campaign.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { CreateCampaignStepDto } from '../campaign-step/dto/create-campaign-step.dto';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { ApiExcludeEndpoint } from '@nestjs/swagger';
import { ApiResponse as ApiResponseUtil } from 'src/common/utils/api-response';

@ApiTags('Campaigns')
@UseGuards(PortalAuthGuard)
@Controller('campaigns')
export class CampaignsController {
  constructor(private readonly service: CampaignsService) {}

  // -------------------------------------------------------
  // CAMPAIGN CRUD
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Post()
  @ApiOperation({ summary: 'Create a new campaign' })
  @ApiBody({ type: CreateCampaignDto })
  @ApiResponse({ status: 201, description: 'Campaign created' })
  async create(@Body() dto: CreateCampaignDto) {
    const campaign = await this.service.create(dto);

    return ApiResponseUtil.success(
      campaign,
      'Campaign created successfully.',
      201,
    );

  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get()
  @ApiOperation({ summary: 'Get all campaigns for a tenant' })
  @ApiQuery({ name: 'tenantId', required: true })
  async findAll(@Query('tenantId') tenantId: string) {
    if (!tenantId) {
      throw new BadRequestException('tenantId is required');
    }

    const campaigns = await this.service.findAll(tenantId);

    if (!campaigns || campaigns.length === 0) {
      throw new NotFoundException('Campaign not found.');
    }

    return {
      statusCode: 200,
      message: 'Campaigns fetched successfully.',
      data: campaigns,
    };
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get(':id')
  @ApiOperation({ summary: 'Get campaign by ID' })
  @ApiParam({ name: 'id', required: true })
  async findOne(@Param('id') id: string) {
    const campaign = await this.service.findOne(id);

    return {
      statusCode: 200,
      message: 'Campaign fetched successfully.',
      data: campaign,
    };
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Delete(':id')
  @ApiOperation({ summary: 'Soft delete a campaign' })
  @ApiParam({ name: 'id', required: true })
  @ApiResponse({ status: 200, description: 'Campaign soft deleted successfully' })
  async remove(@Param('id') id: string) {
    const result = await this.service.remove(id);

    return ApiResponseUtil.success(
      null,
      result.message,
      200,
    );
  }

  // -------------------------------------------------------
  // BOT LOOKUP
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Get('bot/by-tenant/:tenantId')
  @ApiOperation({ summary: 'Get bot configuration for tenant' })
  @ApiParam({ name: 'tenantId' })
  getBotByTenant(@Param('tenantId') tenantId: string) {
    return this.service.findBotByTenant(tenantId);
  }

  // -------------------------------------------------------
  // STEPS
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Post(':id/steps')
  @ApiOperation({ summary: 'Create a new step for campaign' })
  @ApiParam({ name: 'id' })
  @ApiBody({ type: CreateCampaignStepDto })
  async createStep(
    @Param('id') campaignId: string,
    @Body() dto: CreateCampaignStepDto,
  ) {
    dto.campaignId = campaignId;

    const step = await this.service.createStep(campaignId, dto);

    return {
      statusCode: 201,
      message: 'Campaign step created successfully.',
      data: step,
    };
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Post('campaign-steps')
  @ApiOperation({ summary: 'Create a new campaign step' })
  @ApiBody({ type: CreateCampaignStepDto })
  @ApiResponse({ status: 201, description: 'Campaign step created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid campaign step data' })
  async createCampaign(@Body() dto: CreateCampaignStepDto) {
    const step = await this.service.createCampaign(dto);

    return {
      statusCode: 201,
      message: 'Campaign step created successfully.',
      data: step,
    };
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  //@ApiExcludeEndpoint()
  @Get(':id/steps')
  @ApiOperation({ summary: 'Get all campaign steps' })
  @ApiParam({ name: 'id' })
  getSteps(@Param('id') campaignId: string) {
    return this.service.getSteps(campaignId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()  
  @Delete('steps/:stepId')
  @ApiOperation({ summary: 'Delete campaign step' })
  @ApiParam({ name: 'stepId' })
  removeStep(@Param('stepId') stepId: string) {
    return this.service.removeStep(stepId);
  }

  // -------------------------------------------------------
  // SCHEDULE FULL CAMPAIGN
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Post(':id/schedule')
  @ApiOperation({ summary: 'Schedule entire campaign for execution' })
  @ApiParam({ name: 'id' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        date: { type: 'string', example: '2025-01-01T10:00:00Z' },
        tenantId: { type: 'string' },
      },
    },
  })
  scheduleCampaign(
    @Param('id') campaignId: string,
    @Body('date') date: string,
    @Body('tenantId') tenantId: string,
  ) {
    if (!tenantId) throw new BadRequestException('tenantId required');
    if (!date) throw new BadRequestException('date is required');

    return this.service.scheduleCampaign(
      campaignId,
      new Date(date),
      tenantId,
    );
  }

  // -------------------------------------------------------
  // ADD SUBSCRIBERS FROM GROUP
  // -------------------------------------------------------
  @Post('add-subscribers-from-group')
  @ApiOperation({ summary: 'Add subscribers from contact group to campaign' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        campaignId: { type: 'string' },
        contactGroupId: { type: 'string' },
        tenantId: { type: 'string' },
      },
      required: ['campaignId', 'contactGroupId', 'tenantId'],
    },
  })
  async addSubscribersFromGroup(
    @Body('campaignId') campaignId: string,
    @Body('contactGroupId') groupId: string,
    @Body('tenantId') tenantId: string,
  ) {
    if (!campaignId) {
      throw new BadRequestException('campaignId is required');
    }

    if (!groupId) {
      throw new BadRequestException('contactGroupId is required');
    }

    if (!tenantId) {
      throw new BadRequestException('tenantId is required');
    }

    return this.service.addSubscribersFromGroup(
      campaignId,
      groupId,
      tenantId,
    );
  }

  // -------------------------------------------------------
  // RUN STEP NOW (INSTANT)
  // -------------------------------------------------------

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Post('run-step')
  @ApiOperation({ summary: 'Run a campaign step immediately' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: { campaignId: { type: 'string' }, stepId: { type: 'string' } },
      required: ['campaignId', 'stepId'],
    },
  })
  runStepNow(
    @Body('campaignId') campaignId: string,
    @Body('stepId') stepId: string,
  ) {
    return this.service.runStepNow(campaignId, stepId);
  }

  // -------------------------------------------------------
  // SCHEDULE SINGLE STEP
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Post('schedule-step')
  @ApiOperation({ summary: 'Schedule an individual step' })  
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        campaignId: { type: 'string' },
        stepId: { type: 'string' },
        delayMinutes: { type: 'number', example: 30 },
      },
    },
  })
  scheduleStep(
    @Body('campaignId') campaignId: string,
    @Body('stepId') stepId: string,
    @Body('delayMinutes') delayMinutes: number,
  ) {

    return this.service.scheduleStepForCampaign(
      campaignId,
      stepId,
      delayMinutes,
    );
  }

  // -------------------------------------------------------
  // STEP STATUS
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Get(':campaignId/step-status')
  @ApiQuery({ name: 'tenantId', required: true })
  async getStepStatus(
    @Param('campaignId') campaignId: string,
    @Query('tenantId') tenantId: string,
    @Query('stepId') stepId?: string,
  ) {
    return {
      statusCode: 200,
      data: await this.service.getStepStatus(
        campaignId,
        tenantId,
        stepId,
      ),
    };
  }

  // -------------------------------------------------------
  // RETRY FAILED STEP RUNS
  // -------------------------------------------------------
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiExcludeEndpoint()
  @Post(':campaignId/retry-step')
  @ApiOperation({ summary: 'Retry a failed step run' })
  @ApiParam({ name: 'campaignId' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        stepRunId: { type: 'string' },
      },
      required: ['stepRunId'],
    },
  })
  async retryStep(
    @Param('campaignId') campaignId: string,
    @Body('stepRunId') stepRunId: string,
  ) {
    const result = await this.service.retryStep(
      campaignId,
      stepRunId,
    );

    return {
      statusCode: 200,
      message: result.message,
    };
  }

}
