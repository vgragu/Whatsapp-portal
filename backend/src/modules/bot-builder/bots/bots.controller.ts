import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  BadRequestException,
  UseGuards,
  Request,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiQuery,
  ApiParam,
  ApiBody,
  ApiBearerAuth,
} from '@nestjs/swagger';

import { CreateBotDto } from './dto/create-bot.dto';
import { UpdateBotDto } from './dto/update-bot.dto';
import { BotService } from './bots.service';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';

@ApiTags('Bots')
@UseGuards(PortalAuthGuard)
@ApiBearerAuth()
@Controller('bots')
export class BotController {
  constructor(private readonly botService: BotService) { }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Create a new bot' })
  @ApiBody({ type: CreateBotDto })
  @ApiResponse({ status: 201, description: 'Bot created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  create(@Body() createBotDto: CreateBotDto, @Request() req) {
    return this.botService.create(createBotDto, req.user.id);
  }

  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get all bots' })
  @ApiQuery({ name: 'tenantId', required: false })
  @ApiResponse({ status: 200, description: 'List of bots returned' })
  findAll(@Query('tenantId') tenantId?: string) {
    return this.botService.findAll(tenantId);
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get a bot by ID' })
  @ApiParam({ name: 'id', required: true })
  @ApiResponse({ status: 200, description: 'Bot found' })
  @ApiResponse({ status: 404, description: 'Bot not found' })
  findOne(@Param('id') id: string) {
    return this.botService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update a bot' })
  @ApiParam({ name: 'id', required: true })
  @ApiBody({ type: UpdateBotDto })
  @ApiResponse({ status: 200, description: 'Bot updated successfully' })
  update(
    @Param('id') id: string,
    @Body() updateBotDto: UpdateBotDto,
    @Request() req,
  ) {
    if (!updateBotDto || Object.keys(updateBotDto).length === 0) {
      throw new BadRequestException('Request body cannot be empty.');
    }

    return this.botService.update(id, updateBotDto, req.user.id);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete a bot' })
  @ApiParam({ name: 'id' })
  @ApiResponse({ status: 200, description: 'Bot deleted' })
  @ApiResponse({ status: 404, description: 'Bot not found' })
  remove(@Param('id') id: string) {
    return this.botService.remove(id);
  }
}
