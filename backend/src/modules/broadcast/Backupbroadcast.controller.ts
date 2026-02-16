// src/modules/broadcast/broadcast.controller.ts
import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Patch,
  Delete,
  Query,
} from '@nestjs/common';
import { BroadcastService } from './broadcast.service';
import { CreateBroadcastDto } from './dto/create-broadcast.dto';
import { UpdateBroadcastDto } from './dto/update-broadcast.dto';

@Controller('broadcasts')
export class BroadcastController {
  constructor(private readonly broadcastService: BroadcastService) {}

  // -----------------------
  // DRAFTS (separate path)
  // -----------------------

  @Post('drafts')
  async saveDraft(@Body() dto: any) {
    return this.broadcastService.saveDraft(dto);
  }

  // ✅ NEW: list all drafts
  @Get('drafts')
  findDrafts(@Query('tenantId') tenantId: string) {
    return this.broadcastService.findAllDrafts(tenantId);
  }

  // ✅ NEW: get single draft (for "Load Draft" button, optional)
  @Get('drafts/:id')
  findDraft(@Param('id') id: string) {
    return this.broadcastService.findDraftById(id);
  }

  @Delete('drafts/:id')
  deleteDraft(@Param('id') id: string) {
    return this.broadcastService.deleteDraft(id);
  }

  @Patch('drafts/:id')
  async updateDraft(
    @Param('id') id: string,
    @Body() data: any,
  ) {
    return this.broadcastService.updateDraft(id, data);
  }

  /**
   * CREATE BROADCAST
   * Frontend sends:
   *  - sender
   *  - contacts[]
   *  - messageType
   *  - messageText/media/template
   *  - templateComponents (JSON string)
   */
  @Post()
  async create(@Body() createBroadcastDto: CreateBroadcastDto) {
    return this.broadcastService.create(createBroadcastDto);
  }

  /**
   * GET ALL BROADCASTS
   */
  @Get()
  async findAll() {
    return this.broadcastService.findAll();
  }

  /**
   * GET ONE BROADCAST
   */
  @Get(':id')
  async findOne(@Param('id') id: string, @Query('tenantId') tenantId: string) {
    return this.broadcastService.findOne(id, tenantId);
  }

  /**
   * UPDATE BROADCAST
   */
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @Body() updateBroadcastDto: UpdateBroadcastDto,
  ) {
    return this.broadcastService.update(id, updateBroadcastDto);
  }

  /**
   * DELETE BROADCAST
   */
  @Delete(':id')
  async remove(@Param('id') id: string) {
    return this.broadcastService.remove(id);
  }

  /**
   * DELETE ALL PENDING JOBS
   */
  @Delete('cleanup')
  async cleanupJobs(@Query('scheduleType') scheduleType?: string) {
    return this.broadcastService.clearPendingJobs(scheduleType);
  }

  /**
   * DELETE JOBS BY BROADCAST ID
   */
  @Delete('cleanup/:broadcastId')
  async cleanupByBroadcast(@Param('broadcastId') broadcastId: string) {
    return this.broadcastService.clearJobsByBroadcastId(broadcastId);
  }

  /**
   * BROADCAST STATUS STATS
   */
  @Get(':id/stats')
  async getStats(@Param('id') id: string) {
    return this.broadcastService.getBroadcastStats(id);
  }

  @Get(':id/contacts')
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

  @Post('recipient/retry/bulk')
  async bulkRetryRecipients(@Body() body: { ids: string[] }) {
    return this.broadcastService.bulkRetryRecipients(body.ids);
  }

  @Post("recipient/retry/:id")
  async retryRecipient(@Param("id") id: string) {
    return this.broadcastService.retryRecipient(id);
  }

}
