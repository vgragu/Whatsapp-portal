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
  Query,
} from '@nestjs/common';

import { ConversationService } from './conversation.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';

@ApiTags('Conversations')   // 🔥 Swagger Tag
@Controller('conversations')
export class ConversationController {
  private readonly logger = new Logger(ConversationController.name);

  constructor(private readonly conversationService: ConversationService) {}

  // ---------------------------------------------------------------------
  // CREATE
  // ---------------------------------------------------------------------
  @Post()
  @ApiOperation({ summary: 'Create a new conversation manually' })
  @ApiBody({ type: CreateConversationDto })
  @ApiResponse({ status: 201, description: 'Conversation created successfully' })
  @ApiResponse({ status: 400, description: 'Validation error' })
  async create(@Body() dto: CreateConversationDto) {
    this.logger.log(`POST /conversations - body: ${JSON.stringify(dto)}`);

    try {
      const conversation = await this.conversationService.create(dto);
      return conversation;
    } catch (error) {
      this.logger.error('Failed to create conversation', error);
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  // ---------------------------------------------------------------------
  // FIND ALL
  // ---------------------------------------------------------------------
  @Get()
  @ApiOperation({ summary: 'Get all conversations for a business (tenant)' })
  @ApiQuery({ name: 'businessId', required: true })
  @ApiQuery({ name: 'phoneNumber', required: false })
  @ApiResponse({ status: 200, description: 'List of conversations returned' })
  async findAll(
    @Query('businessId') businessId: string,
    @Query('phoneNumber') phoneNumber?: string,
  ) {
    this.logger.log(
      `GET /conversations?businessId=${businessId}&phoneNumber=${phoneNumber || ''}`,
    );

    if (!businessId) {
      throw new HttpException(
        'businessId query parameter is required',
        HttpStatus.BAD_REQUEST,
      );
    }

    try {
      return await this.conversationService.findAll(businessId, phoneNumber);
    } catch (error) {
      this.logger.error('Failed to fetch conversations', error);
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ---------------------------------------------------------------------
  // FIND ONE BY ID
  // ---------------------------------------------------------------------
  @Get(':id')
  @ApiOperation({ summary: 'Get conversation by ID' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation data returned' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async findOne(@Param('id') id: string) {
    this.logger.log(`GET /conversations/${id}`);

    try {
      return await this.conversationService.findOne(id);
    } catch (error) {
      this.logger.error(`Failed to fetch conversation ${id}`, error);
      throw new HttpException(error.message, HttpStatus.NOT_FOUND);
    }
  }

  // ---------------------------------------------------------------------
  // UPDATE
  // ---------------------------------------------------------------------
  @Patch(':id')
  @ApiOperation({ summary: 'Update a conversation by ID' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiBody({ type: UpdateConversationDto })
  @ApiResponse({ status: 200, description: 'Conversation updated' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateConversationDto,
  ) {
    this.logger.log(`PATCH /conversations/${id}`);

    try {
      return await this.conversationService.update(id, dto);
    } catch (error) {
      this.logger.error(`Failed to update ${id}`, error);
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  // ---------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a conversation by ID' })
  @ApiParam({ name: 'id', description: 'Conversation ID' })
  @ApiResponse({ status: 200, description: 'Conversation deleted' })
  async remove(@Param('id') id: string) {
    this.logger.log(`DELETE /conversations/${id}`);

    try {
      return await this.conversationService.remove(id);
    } catch (error) {
      this.logger.error(`Failed to delete ${id}`, error);
      throw new HttpException(error.message, HttpStatus.BAD_REQUEST);
    }
  }

  // ---------------------------------------------------------------------
  // GET OR CREATE
  // ---------------------------------------------------------------------
  @Post('getOrCreate')
  @ApiOperation({
    summary: 'Find a conversation by phone & business, or create new',
  })
  @ApiBody({
    schema: {
      example: {
        phoneNumber: '9876543210',
        businessId: 'tenant_123',
        customerName: 'John Doe',
      },
    },
  })
  @ApiResponse({ status: 200, description: 'Conversation returned or created' })
  async getOrCreate(@Body() body: any) {
    const { phoneNumber, businessId, customerName } = body;

    if (!phoneNumber) {
      throw new HttpException('phoneNumber is required', HttpStatus.BAD_REQUEST);
    }

    if (!businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    this.logger.log(`POST /getOrCreate => ${phoneNumber}`);

    try {
      return await this.conversationService.getOrCreateConversation(
        phoneNumber,
        businessId,
        customerName,
      );
    } catch (error) {
      this.logger.error('getOrCreate failed', error);
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ---------------------------------------------------------------------
  // FIND BY PHONE
  // ---------------------------------------------------------------------
  @Get('findByPhone')
  @ApiOperation({ summary: 'Find conversation by phone + businessId' })
  @ApiQuery({ name: 'phone', required: true })
  @ApiQuery({ name: 'businessId', required: true })
  @ApiResponse({ status: 200, description: 'Conversation returned' })
  @ApiResponse({ status: 404, description: 'Conversation not found' })
  async findByPhone(
    @Query('phone') phone: string,
    @Query('businessId') businessId: string,
  ) {
    if (!phone) {
      throw new HttpException('phone is required', HttpStatus.BAD_REQUEST);
    }

    if (!businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    try {
      const conv = await this.conversationService.findByPhoneNumber(
        phone,
        businessId,
      );

      if (!conv) {
        throw new HttpException(
          `No conversation found for phone=${phone}`,
          HttpStatus.NOT_FOUND,
        );
      }

      return conv;
    } catch (error) {
      this.logger.error('findByPhone failed', error);
      throw error;
    }
  }
}
