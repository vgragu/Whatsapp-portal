// src/modules/twoway/twoway.controller.ts
import { 
  Controller, 
  Get, 
  Post, 
  Body, 
  Put, 
  Delete, 
  Param, 
  Logger, 
  UseGuards
} from '@nestjs/common';
import { TwowayService } from './twoway.service';
import { CreateTwowayDto } from './dto/create-twoway.dto';
import { UpdateTwowayDto } from './dto/update-twoway.dto';
import { TwowayGateway } from './twoway.gateway';
import { PortalAuthGuard } from '../auth/portal-auth.guard';

@Controller('twoway')
@UseGuards(PortalAuthGuard)
export class TwowayController {
  private readonly logger = new Logger(TwowayController.name);

  constructor(
    private readonly twowayService: TwowayService,
    private readonly gateway: TwowayGateway,
  ) {}

  @Post('create-user')
  async create(@Body() createTwowayDto: CreateTwowayDto) { /* same as before */ }

  @Get('users') async findAll() { /* same as before */ }

  @Get('user/:id') async findOne(@Param('id') id: string) { /* same as before */ }

  @Put('user/:id') async update(@Param('id') id: string, @Body() dto: UpdateTwowayDto) { /* same as before */ }

  @Delete('user/:id') async remove(@Param('id') id: string) { /* same as before */ }

  // broadcast endpoint: SKIP outbound duplicates
  @Post('broadcast')
  async broadcast(@Body() body: { conversationId: string; message: any }) {
    this.logger.log(`🔥 POST /twoway/broadcast - conversation: ${body.conversationId}`);
    const { conversationId, message } = body;
    if (message?.direction === 'OUTBOUND') {
      this.logger.log(`⛔ Skipped OUTBOUND duplicate broadcast for conversation: ${conversationId}`);
      return { success: false, skipped: true };
    }
    this.gateway.sendNewMessage(conversationId, message);
    return { success: true };
  }

  // typing endpoint (this must be reachable)
  @Post('typing')
  async typing(@Body() body: { conversationId: string; typing: boolean; senderId: string }) {
    const { conversationId, typing, senderId } = body;
    this.logger.log(`✍️ POST /twoway/typing - conv: ${conversationId}, typing: ${typing}, sender: ${senderId}`);
    this.gateway.sendTyping(conversationId, typing, senderId);
    return { success: true };
  }
}
