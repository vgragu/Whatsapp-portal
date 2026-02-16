import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Patch,
  Delete,
  Query,
  UseGuards,
} from '@nestjs/common';

import {
  ApiTags,
  ApiBody,
  ApiParam,
  ApiQuery,
  ApiOperation,
  ApiBearerAuth,
  ApiConsumes,
  ApiProduces,
  ApiResponse,
  ApiNotFoundResponse,
  ApiBadRequestResponse,
  ApiExcludeEndpoint,
} from '@nestjs/swagger';

import { BroadcastService } from './broadcast.service';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { UpdateBroadcastDto } from './dto/update-broadcast.dto';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { Role } from '../auth/roles.enum';
import { Roles } from '../auth/roles.decorator';

@UseGuards(PortalAuthGuard)
@ApiTags('Broadcasts')
@ApiBearerAuth()
@Controller('broadcasts')
export class BroadcastController {
  constructor(private readonly broadcastService: BroadcastService) { }

  // -------------------------------------
  // DRAFTS
  // -------------------------------------

  @ApiOperation({ summary: 'Save a new draft' })
  @ApiConsumes('application/json')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          example: 'Welcome Campaign Draft',
        },
        tenantId: {
          type: 'string',
          example: '69300a6695181d87985c15c6',
        },
        payload: {
          type: 'object',
          example: {
            message: 'Hello {{name}}',
            mediaType: 'text',
          },
        },
        createdBy: {
          type: 'string',
          default: 'system',
          example: 'admin_user',
        },
      },
      required: ['tenantId', 'name', 'createdBy'],
    },
  })
  @Post('drafts')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async saveDraft(@Body() dto: any) {
    return this.broadcastService.saveDraft(dto);
  }

  @ApiOperation({ summary: 'List all drafts' })
  @ApiQuery({ name: 'tenantId', required: false })
  @Get('drafts')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  findDrafts(@Query('tenantId') tenantId: string, @Query("page") page: number = 1, @Query("limit") limit: number = 10) {
    return this.broadcastService.findAllDrafts(tenantId, Number(page), Number(limit));
  }

  @ApiOperation({ summary: 'Get a single draft' })
  @ApiParam({ name: 'id' })
  @Get('drafts/:id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  findDraft(@Param('id') id: string) {
    return this.broadcastService.findDraftById(id);
  }

  @ApiOperation({ summary: 'Delete a draft' })
  @ApiParam({ name: 'id' })
  @Delete('drafts/:id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  deleteDraft(@Param('id') id: string) {
    return this.broadcastService.deleteDraft(id);
  }

  @ApiOperation({ summary: 'Update a draft' })
  @ApiParam({ name: 'id', example: 'draft_123' })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          example: 'Updated Draft Name',
        },
        payload: {
          type: 'object',
          example: {
            message: 'Updated payload',
          },
        },
      },
    },
  })
  @Patch('drafts/:id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async updateDraft(
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.broadcastService.updateDraft(id, data);
  }

  // -------------------------------------
  // BROADCASTS
  // -------------------------------------

  @ApiOperation({ summary: 'Create a broadcast' })
  @ApiConsumes('application/json')
  @ApiBody({
    schema: {
      type: 'object',

      // ✅ TELL SWAGGER WHAT IS MANDATORY
      required: [
        'name',
        'tenantId',
        'sender',
        'messageType',
        'createdBy',
        'audienceType',
        'scheduleType',
      ],

      example: {
        name: 'New Year Campaign',
        tenantId: '69300a6695181d87985c15c6',
        sender: 'NibavLifts',
        messageType: 'free-text',
        messageText: 'Hello customer, welcome!',
        mediaUrl: 'https://example.com/image.jpg',
        caption: 'Happy New Year!',
        createdBy: 'system',
        audienceType: 'manual-selection',
        templateId: 'template_123',
        templateComponents: [
          { type: 'body', text: 'Hello {{1}}' },
        ],
        contacts: [
          { id: 'contact_1', phone: '919876543210' },
        ],
        scheduleType: 'none',
        interval: 0,
        cron: '',
      },
    },
  })
  @Post()
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async create(@Body() dto: CreateBroadcastDto) {
    return this.broadcastService.create(dto);
  }

  @ApiOperation({ summary: 'Get all broadcasts' })
  @ApiQuery({
    name: 'tenantId',
    required: false,
    example: '69300a6695181d87985c15c6',
  })
  @ApiResponse({
    status: 200,
    description: 'Broadcast list',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid tenantId',
    example: {
      statusCode: 400,
      message: 'Invalid tenantId: 69300a6695181d87985c15c6',
      error: 'Bad Request',
    },
  })
  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async findAll(
    @Query('tenantId') tenantId?: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
  ) {
    return this.broadcastService.findAll(tenantId, Number(page), Number(limit));
  }

  @ApiOperation({ summary: 'Get a broadcast by ID' })
  @ApiParam({ name: 'id' })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiNotFoundResponse({
    description: 'Broadcast not found',
    schema: {
      example: {
        statusCode: 404,
        message: 'Broadcast not found',
        error: 'Not Found',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid tenantId',
    schema: {
      example: {
        statusCode: 400,
        message: 'Invalid tenantId: tenant_123',
        error: 'Bad Request',
      },
    },
  })
  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async findOne(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.broadcastService.findOne(id, tenantId);
  }

  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Update a broadcast' })
  @ApiConsumes('application/json')
  @ApiParam({ name: 'id', example: '6965ef5d5873c7fd8c23f692' })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiBody({
    schema: {
      type: 'object',
      example: {
        name: 'Updated Campaign Name',
        sender: 'NibavLifts',
        messageType: 'free-text',
        messageText: 'Updated broadcast message',
        mediaUrl: 'https://example.com/updated-image.jpg',
        caption: 'Updated caption',
        audienceType: 'manual-selection',
        contacts: [
          {
            id: 'contact_1',
            phone: '919876543210'
          }
        ],
        scheduleType: 'none',     // ✅ FIXED
        interval: 0,              // valid when scheduleType = interval
        cron: ''                  // valid when scheduleType = cron
      }
    }
  })
  @ApiResponse({
    status: 200,
    example: {
      id: 'broadcast_123',
      status: 'UPDATED',
      updatedAt: '2026-01-12T12:30:00.000Z'
    }
  })
  @Patch(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateBroadcastDto,
  ) {
    return this.broadcastService.update(id, dto);
  }

  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Delete a broadcast' })
  @ApiParam({ name: 'id' })
  @Delete(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async remove(@Param('id') id: string) {
    return this.broadcastService.remove(id);
  }

  // -------------------------------------
  // JOB CLEANUP
  // -------------------------------------

  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Delete all pending jobs' })
  @ApiQuery({ name: 'scheduleType', required: false })
  @Delete('cleanup')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async cleanupJobs(@Query('scheduleType') scheduleType?: string) {
    return this.broadcastService.clearPendingJobs(scheduleType);
  }

  @ApiOperation({ summary: 'Delete jobs by broadcast ID' })
  @ApiParam({ name: 'broadcastId' })
  @Delete('cleanup/:broadcastId')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async cleanupByBroadcast(@Param('broadcastId') broadcastId: string) {
    return this.broadcastService.clearJobsByBroadcastId(broadcastId);
  }

  // -------------------------------------
  // STATS & CONTACTS
  // -------------------------------------

  @ApiOperation({ summary: 'Get broadcast status stats' })
  @ApiParam({ name: 'id' })
  @Get(':id/stats')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async getStats(@Param('id') id: string) {
    return this.broadcastService.getBroadcastStats(id);
  }

  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Get broadcast contacts' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'status', required: false })
  @Get(':id/contacts')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async getContacts(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 20,
    @Query('search') search: string = "",
    @Query('status') status: string = ""
  ) {
    return this.broadcastService.getBroadcastContacts(
      id,
      Number(page),
      Number(limit),
      search,
      status
    );
  }

  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Bulk retry recipients' })
  @ApiBody({ schema: { example: { ids: ["id1", "id2"] } } })
  @Post('recipient/retry/bulk')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async bulkRetryRecipients(@Body() body: { ids: string[] }) {
    return this.broadcastService.bulkRetryRecipients(body.ids);
  }

  @ApiExcludeEndpoint()
  @ApiOperation({ summary: 'Retry a single recipient' })
  @ApiParam({ name: 'id' })
  @Post('recipient/retry/:id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  async retryRecipient(@Param('id') id: string) {
    return this.broadcastService.retryRecipient(id);
  }
}
