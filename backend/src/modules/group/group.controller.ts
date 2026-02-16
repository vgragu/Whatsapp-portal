import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UploadedFile,
  UseInterceptors,
  Res,
  BadRequestException,
  Query,
  Req,
  UseGuards,
  Request,
} from '@nestjs/common';
import { GroupService } from './group.service';
import { UpdateGroupDto } from './dto/update-group.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import express from 'express';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBadRequestResponse,
  ApiParam,
  ApiQuery,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';

import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('group')
@Controller('group')
@UseGuards(PortalAuthGuard)
export class GroupController {
  myService: any;
  constructor(private readonly groupService: GroupService) { }

  // --- Export history ---
  @Get('export-history')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Get export history for a tenant' })
  @ApiQuery({
    name: 'tenant',
    required: true,
    description: 'Tenant (businessId) identifier',
    example: '68f0c99567d62b6b877cf00c',
  })
  @ApiResponse({ status: 200, description: 'Export history returned' })
  @ApiBadRequestResponse({ description: 'tenant query is required' })
  async getExportHistory(@Query('tenant') tenant: string, @Request() req) {
    if (!tenant) {
      throw new BadRequestException('tenant query is required');
    }
    return this.groupService.getExportHistory(tenant);
  }

  // --- Import history ---
  @Get('import-history')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get import history for a tenant' })
  @ApiQuery({
    name: 'tenant',
    required: true,
    description: 'Tenant (businessId) identifier',
    example: '68f0c99567d62b6b877cf00c',
  })
  @ApiResponse({ status: 200, description: 'Import history returned' })
  @ApiBadRequestResponse({ description: 'tenant query is required' })
  async getImportHistory(
    @Query('tenant') tenant: string,
    @Req() req: express.Request,
  ) {
    if (!tenant) {
      throw new BadRequestException('tenant query is required');
    }
    return this.groupService.getImportHistory(tenant);
  }

  // --- Get all groups with counts ---
  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get all groups with counts for a tenant' })
  @ApiQuery({
    name: 'tenant',
    required: true,
    description: 'Tenant (businessId) identifier',
    example: '68f0c99567d62b6b877cf00c',
  })
  @ApiResponse({ status: 200, description: 'Groups with counts returned' })
  @ApiBadRequestResponse({ description: 'tenant query is required' })
  async getGroups(
    @Query('tenant') tenant: string,
    @Req() req: express.Request,
  ) {
    if (!tenant) {
      throw new BadRequestException('tenant query is required');
    }
    return this.groupService.findAllWithCounts(tenant);
  }

  // --- Create group with CSV/XLSX upload ---
  @Post('create-with-csv')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Create a group by uploading CSV or XLSX' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'CSV or XLSX file',
        },
        name: { type: 'string', description: 'Group name', example: 'Leads' },
        tenant: {
          type: 'string',
          description: 'Tenant (businessId)',
          example: '68f0c99567d62b6b877cf00c',
        },
        channel: {
          type: 'string',
          description: 'Optional channel',
          example: 'whatsapp',
        },
        countryMode: {
          type: 'string',
          description: 'Optional country mode',
          example: 'include|exclude',
        },
        country: {
          type: 'string',
          description: 'Optional country filter',
          example: 'India',
        },
      },
      required: ['file', 'name', 'tenant'],
    },
  })
  @ApiResponse({ status: 201, description: 'Group created and CSV processed' })
  @ApiBadRequestResponse({ description: 'Invalid file or missing fields' })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads',
        filename: (req, file, callback) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          callback(null, uniqueSuffix + extname(file.originalname));
        },
      }),
      fileFilter: (req, file, callback) => {
        if (!file.originalname.match(/\.(csv|xlsx)$/)) {
          return callback(
            new BadRequestException('Only CSV or XLSX files are allowed!'),
            false,
          );
        }
        callback(null, true);
      },
    }),
  )
  async createWithCsv(
    @UploadedFile() file: Express.Multer.File,
    @Body('name') name: string,
    @Body('tenant') tenant: string,
    @Request() req,
    @Body('channel') channel?: string,
    @Body('countryMode') countryMode?: string,
    @Body('country') country?: string,
  ) {
    if (!file) {
      throw new BadRequestException('CSV or XLSX file is required.');
    }
    if (!name) {
      throw new BadRequestException('Group name is required.');
    }
    if (!tenant) {
      throw new BadRequestException('Tenant (businessId) is required.');
    }

    return this.groupService.createGroupAndAssignCsv(
      file,
      name,
      tenant,
      req.user.id,
      {
        channel,
        countryMode,
        country,
      },
    );
  }

  // --- Get single group by ID ---
  @ApiExcludeEndpoint()
  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get a single group by ID' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Group ID',
    example: '697090a224ea8195bccb6784',
  })
  @ApiResponse({ status: 200, description: 'Group returned' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async findOne(@Param('id') id: string) {
    return this.groupService.findOne(id);
  }

  // --- Update a group ---
  @ApiExcludeEndpoint()
  @Patch(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Update a group' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Group ID',
    example: '64b8f2...',
  })
  @ApiBody({ type: UpdateGroupDto })
  @ApiResponse({ status: 200, description: 'Group updated' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async update(
    @Param('id') id: string,
    @Body() updateGroupDto: UpdateGroupDto,
  ) {
    return this.groupService.update(id, updateGroupDto);
  }

  // --- Rename a group ---
  @Patch(':id/rename')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Rename a group' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Group ID',
    example: '696f712291f1b492c55dc818',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'New Group Name' },
      },
      required: ['name'],
    },
  })
  @ApiResponse({ status: 200, description: 'Group renamed' })
  async renameGroup(@Param('id') id: string, @Body('name') name: string) {
    return this.groupService.renameGroup(id, name);
  }

  // --- Delete a group ---
  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete a group' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Group ID',
    example: '697090a224ea8195bccb6784',
  })
  @ApiResponse({ status: 200, description: 'Group deleted' })
  @ApiResponse({ status: 404, description: 'Group not found' })
  async remove(@Param('id') id: string) {
    return this.groupService.remove(id);
  }

  // --- Export group as CSV ---
  @Get(':id/export')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Export a group as CSV' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Group ID',
    example: '696f712291f1b492c55dc818',
  })
  @ApiQuery({
    name: 'tenant',
    required: true,
    description: 'Tenant (businessId) identifier',
    example: '68f0c99567d62b6b877cf00c',
  })
  @ApiResponse({
    status: 200,
    description: 'CSV file will be streamed as response',
  })
  @ApiBadRequestResponse({ description: 'tenant query is required' })
  async exportGroup(
    @Param('id') id: string,
    @Query('tenant') tenant: string,
    @Res() res: express.Response,
    @Request() req,
  ) {
    return this.groupService.exportGroupToCsv(id, res, tenant, req.user.id);
  }

  @Get(':id/export-conversations')
  @Roles(Role.ADMIN)
  async exportConversations(
    @Param('id') id: string,
    @Query('tenant') tenant: string,
    @Res() res: express.Response,
    @Request() req,
  ) {
    const contactIdToExport = id;
    const exportingUserId = req.user.id;
    return this.groupService.exportConversationsToCsv(
      exportingUserId,
      contactIdToExport,
      tenant,
      res,
    );
  }
}
