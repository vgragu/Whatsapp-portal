import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Logger,
  HttpException,
  HttpStatus,
  UseGuards,
  HttpCode,
} from '@nestjs/common';

import { MessageService } from './message.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiParam,
} from '@nestjs/swagger';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';

@ApiTags('Messages')   // 🔥 Swagger Group Name
@Controller('conversations/:conversationId/messages')
@UseGuards(PortalAuthGuard)
export class MessageController {
  private readonly logger = new Logger(MessageController.name);

  constructor(private readonly messageService: MessageService) {}

  // ---------------------------------------------------------------------
  // CREATE MESSAGE
  // ---------------------------------------------------------------------
@Post()
@Roles(Role.ADMIN)
@HttpCode(HttpStatus.CREATED)
@ApiOperation({ summary: 'Create a new message inside a conversation' })
@ApiParam({
  name: 'conversationId',
  description: 'ID of the conversation this message belongs to',
})
@ApiBody({ type: CreateMessageDto })
@ApiResponse({ status: 201, description: 'Message created successfully' })
@ApiResponse({ status: 400, description: 'Validation error' })
@ApiResponse({ status: 404, description: 'Conversation not found' })
async create(
  @Param('conversationId') conversationId: string,
  @Body() dto: CreateMessageDto,
) {
  const message = await this.messageService.create(conversationId, dto);

  return {
    message: 'Message created successfully',
    data: message,
  };
}


  // ---------------------------------------------------------------------
  // GET ALL MESSAGES
  // ---------------------------------------------------------------------
@Get()
@Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
@ApiOperation({ summary: 'Get all messages inside a conversation' })
@ApiParam({
  name: 'conversationId',
  description: 'Conversation ID',
})
@ApiResponse({
  status: 200,
  description: 'List of all messages in this conversation',
})
@ApiResponse({
  status: 404,
  description: 'Conversation or messages not found',
})
async findAll(@Param('conversationId') conversationId: string) {
  this.logger.log(`GET /conversations/${conversationId}/messages`);

  const messages = await this.messageService.findAll(conversationId);

  return {
    message: 'Messages fetched successfully',
    data: messages,
  };
}


  // ---------------------------------------------------------------------
  // GET A SINGLE MESSAGE
  // ---------------------------------------------------------------------
@Get(':id')
@Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
@ApiOperation({ summary: 'Get a single message by ID' })
@ApiParam({
  name: 'conversationId',
  description: 'Conversation ID',
  required: true,
})
@ApiParam({
  name: 'id',
  description: 'Message ID',
  required: true,
})
@ApiResponse({ status: 200, description: 'Message returned successfully' })
@ApiResponse({ status: 404, description: 'Message not found' })
async findOne(
  @Param('conversationId') conversationId: string,
  @Param('id') id: string,
) {
  this.logger.log(
    `GET /conversations/${conversationId}/messages/${id}`,
  );

  const message = await this.messageService.findOne(conversationId, id);

  return {
    message: 'Message fetched successfully',
    data: message,
  };
}


  // ---------------------------------------------------------------------
  // UPDATE MESSAGE
  // ---------------------------------------------------------------------
@Patch(':id')
@Roles(Role.ADMIN, Role.MANAGER)
@ApiOperation({ summary: 'Update an existing message' })
@ApiParam({
  name: 'conversationId',
  description: 'Conversation ID',
  required: true,
})
@ApiParam({
  name: 'id',
  description: 'Message ID',
  required: true,
})
@ApiBody({ type: UpdateMessageDto })
@ApiResponse({ status: 200, description: 'Message updated successfully' })
@ApiResponse({ status: 404, description: 'Message not found' })
@ApiResponse({ status: 400, description: 'Invalid update data' })
async update(
  @Param('conversationId') conversationId: string,
  @Param('id') id: string,
  @Body() dto: UpdateMessageDto,
) {
  this.logger.log(
    `PATCH /conversations/${conversationId}/messages/${id}`,
  );

  const updatedMessage = await this.messageService.update(
    conversationId,
    id,
    dto,
  );

  return {
    message: 'Message updated successfully',
    data: updatedMessage,
  };
}


  // ---------------------------------------------------------------------
  // DELETE MESSAGE
  // ---------------------------------------------------------------------
@Delete(':id')
@Roles(Role.ADMIN)
@ApiOperation({ summary: 'Delete a message by ID' })
@ApiParam({
  name: 'conversationId',
  description: 'Conversation ID',
  required: true,
})
@ApiParam({
  name: 'id',
  description: 'Message ID',
  required: true,
})
@ApiResponse({ status: 200, description: 'Message deleted successfully' })
@ApiResponse({ status: 404, description: 'Message not found' })
async remove(
  @Param('conversationId') conversationId: string,
  @Param('id') id: string,
) {
  this.logger.log(
    `DELETE /conversations/${conversationId}/messages/${id}`,
  );

  await this.messageService.remove(conversationId, id);

  return {
    message: 'Message deleted successfully',
  };
}

}
