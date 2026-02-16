import { Controller, Get, Post, Body, Param, Delete, Put, UseGuards } from '@nestjs/common';
import { CampaignContactsService } from './campaign-contacts.service';
import { CreateCampaignContactDto } from './dto/create-campaign-contact.dto';
import { UpdateCampaignContactDto } from './dto/update-campaign-contact.dto';
import { BulkAddCampaignContactDto } from './dto/bulk-add-campaign-contact.dto';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { ApiExcludeController } from '@nestjs/swagger';

@ApiExcludeController()
@UseGuards(PortalAuthGuard)
@Controller('campaign-contacts')
export class CampaignContactsController {
  constructor(private readonly service: CampaignContactsService) {}
  
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Post()
  create(@Body() dto: CreateCampaignContactDto) {
    return this.service.create(dto);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Post('bulk-add/:campaignId')
  async bulkAddSubscribers(
    @Param('campaignId') campaignId: string,
    @Body() dto: BulkAddCampaignContactDto,
  ) {
    return this.service.bulkAdd(campaignId, dto);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get('campaign/:campaignId')
  findByCampaign(@Param('campaignId') campaignId: string) {
    return this.service.findByCampaign(campaignId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCampaignContactDto) {
    return this.service.update(id, dto);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Put(':id')
  async updateContact(
    @Param('id') id: string,
    @Body() dto: UpdateCampaignContactDto,
  ) {
    return this.service.update(id, dto);
  }  
}
