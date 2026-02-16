import { Controller, Post, Body, Get, Param, Put, Patch, Delete, UseGuards } from '@nestjs/common';
import { BotTriggerService } from './bot-trigger.service';
import { CreateBotTriggerDto } from './dto/create-bot-trigger.dto';
import { UpdateBotTriggerDto } from './dto/update-bot-trigger.dto';
import { PortalAuthGuard } from '../auth/portal-auth.guard';

import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';

@ApiTags('Bot Triggers')
@UseGuards(PortalAuthGuard)
@ApiBearerAuth()
@Controller('bot-trigger')
export class BotTriggerController {
  constructor(private readonly service: BotTriggerService) { }


  @Post('process')
  async processTrigger(
    @Body() body: { businessId: string; userId: string; messageContent: string }
  ) {
    console.log("🤖 /bot-trigger/process HIT");
    console.log(body);
    return this.service.processInboundMessage(
      body.businessId,
      body.userId,
      body.messageContent
    );
  }

  @Post()
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Create a new bot trigger' })
  create(@Body() dto: CreateBotTriggerDto) {
    return this.service.create(dto);
  }


  @Patch('edit-trigger/:id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Update a bot trigger' })
  update(@Param('id') id: string, @Body() dto: UpdateBotTriggerDto) {
    return this.service.update(id, dto);
  }

  @Get('one/:id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Get(':businessId')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get all triggers for a business' })
  findAll(@Param('businessId') businessId: string) {
    return this.service.findAllByBusiness(businessId);
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @ApiOperation({ summary: 'Delete a bot trigger' })
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
