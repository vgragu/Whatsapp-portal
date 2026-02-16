import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
} from '@nestjs/common';
import { BotFlowsService } from './bot-flows.service';
import { CreateBotFlowDto } from './dto/create-bot-flow.dto';
import { UpdateBotFlowDto } from './dto/update-bot-flow.dto';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';

@ApiTags('Bot Flows')
@ApiBearerAuth()
@UseGuards(PortalAuthGuard)
@Controller('bot-flows')
export class BotFlowsController {
  constructor(private readonly botFlowService: BotFlowsService) { }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post()
  @ApiOperation({ summary: 'Create a new conversation flow for a bot' })
  @ApiBody({ type: CreateBotFlowDto })
  @ApiResponse({
    status: 201,
    description: 'Flow created successfully',
  })
  create(@Body() createBotFlowDto: CreateBotFlowDto, @Request() req) {
    return this.botFlowService.create(createBotFlowDto, req.user.id);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get(':botId')
  @ApiOperation({ summary: 'Get all flows for a specific bot' })
  @ApiParam({ name: 'botId', type: String })
  @ApiResponse({ status: 200, description: 'Flows fetched successfully' })
  findAll(@Param('botId') botId: string) {
    return this.botFlowService.findAll(botId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get('view/:id')
  @ApiOperation({ summary: 'Get a single flow by ID' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Flow fetched successfully' })
  findOne(@Param('id') id: string) {
    return this.botFlowService.findOne(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a flow' })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateBotFlowDto })
  @ApiResponse({ status: 200, description: 'Flow updated successfully' })
  update(@Param('id') id: string, @Body() updateBotFlowDto: UpdateBotFlowDto, @Request() req) {
    return this.botFlowService.update(id, updateBotFlowDto, req.user.id);
  }

  @Roles(Role.ADMIN)
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a flow' })
  @ApiParam({ name: 'id', type: String })
  @ApiResponse({ status: 200, description: 'Flow deleted successfully' })
  remove(@Param('id') id: string) {
    return this.botFlowService.remove(id);
  }
}