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
  UseGuards,
  BadRequestException,
  HttpCode,
  Req,
} from '@nestjs/common';

import { ConversationService } from './conversation.service';
import { CreateConversationDto } from './dto/create-conversation.dto';

import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiQuery,
  ApiParam,
} from '@nestjs/swagger';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/roles.enum';

@ApiTags('Conversations')   // 🔥 Swagger Tag
@Controller('conversations')
@UseGuards(PortalAuthGuard)
export class ConversationController {
  private readonly logger = new Logger(ConversationController.name);

  constructor(private readonly conversationService: ConversationService) { }

  /// ---------------------------------------------------------------------
// CREATE
// ---------------------------------------------------------------------
@Post()
@Roles(Role.ADMIN)
@HttpCode(HttpStatus.CREATED) // ✅ FORCE 201
@ApiOperation({
  summary: 'Create a new conversation manually',
})
@ApiBody({ type: CreateConversationDto })
@ApiResponse({ status: 201, description: 'Conversation created successfully' })
@ApiResponse({ status: 400, description: 'Validation error' })
@ApiResponse({
  status: 409,
  description: 'Conversation already exists with this phone number',
})
async create(@Body() dto: CreateConversationDto) {
  const conversation = await this.conversationService.create(dto);

  return {
    message: 'Conversation created successfully',
    data: conversation,
  };
}



  // ---------------------------------------------------------------------
  // FIND ALL
  // ---------------------------------------------------------------------
  @Get()
  @UseGuards(PortalAuthGuard)
@Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
@ApiOperation({ summary: 'Get all conversations for a business (tenant)' })
@ApiQuery({ name: 'businessId', required: true })
@ApiQuery({ name: 'phoneNumber', required: false })
@ApiResponse({ status: 200, description: 'List of conversations returned' })
@ApiResponse({ status: 400, description: 'Invalid or missing businessId' })
@ApiResponse({ status: 404, description: 'No conversations found' })
async findAll(
  @Query('businessId') businessId: string,
  @Query('phoneNumber') phoneNumber?: string,
    @Req() req?: any,
) {
    const userRole = req?.user?.role;
    const userEmail = req?.user?.email;

  this.logger.log(
    `GET /conversations?businessId=${businessId}&phoneNumber=${phoneNumber || ''} (role: ${userRole}, email: ${userEmail})`,
  );

  if (!businessId) {
    throw new BadRequestException(
      'businessId query parameter is required',
    );
  }

    try {
      return await this.conversationService.findAll(
        businessId,
        phoneNumber,
        userRole,
        userEmail,
      );
    } catch (error) {
      this.logger.error('Failed to fetch conversations', error);
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ---------------------------------------------------------------------
  // FIND ONE BY ID
  // ---------------------------------------------------------------------
@Get(':id')
@Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
@ApiOperation({ summary: 'Get conversation by ID' })
@ApiParam({ name: 'id', description: 'Conversation ID' })
@ApiResponse({ status: 200, description: 'Conversation data returned' })
@ApiResponse({ status: 404, description: 'Conversation not found' })
async findOne(@Param('id') id: string) {
  this.logger.log(`GET /conversations/${id}`);
  const conv = this.conversationService.findOne(id);
      return this.conversationService.maskConversation(conv);
}


  // ---------------------------------------------------------------------
  // UPDATE
  // ---------------------------------------------------------------------
// @Patch(':id')
// @Roles(Role.ADMIN, Role.MANAGER)
// @ApiOperation({ summary: 'Update a conversation by ID' })
// @ApiParam({
//   name: 'id',
//   description: 'Conversation ID',
//   required: true,
//   schema: {
//     type: 'string',
//     example: '69300a6695181d87985c15c6',
//   },
// })
// @ApiBody({ type: UpdateConversationDto })
// @ApiResponse({ status: 200, description: 'Conversation updated' })
// @ApiResponse({ status: 404, description: 'Conversation not found' })
// async update(
//   @Param('id') id: string,
//   @Body() dto: UpdateConversationDto,
// ) {
//   const conv = this.conversationService.update(id, dto);
      //return this.conversationService.maskConversation(conv);
// }


  // ---------------------------------------------------------------------
  // DELETE
  // ---------------------------------------------------------------------
// ---------------------------------------------------------------------
// DELETE
// ---------------------------------------------------------------------
// @Delete(':id')
// @Roles(Role.ADMIN)
// @ApiOperation({ summary: 'Delete a conversation by ID' })
// @ApiParam({
//   name: 'id',
//   description: 'Conversation ID',
//   required: true,
//   schema: {
//     type: 'string',
//     example: '69300a6695181d87985c15c6',
//   },
// })
// @ApiResponse({ status: 200, description: 'Conversation deleted' })
// @ApiResponse({ status: 404, description: 'Conversation not found' })
// async remove(@Param('id') id: string) {
//   this.logger.log(`DELETE /conversations/${id}`);

//   // ✅ Let service + global exception filter handle errors
//   return this.conversationService.remove(id);
// }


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
      businessId: '69300a6695181d87985c15c6',
      customerName: 'John Doe',
    },
  },
})
@ApiResponse({ status: 200, description: 'Conversation returned or created' })
@ApiResponse({ status: 400, description: 'Invalid phone number or businessId' })
@ApiResponse({ status: 404, description: 'Business not found' })
async getOrCreate(@Body() body: any) {
  const { phoneNumber, businessId, customerName } = body;

  this.logger.log(
    `POST /conversations/getOrCreate => phone=${phoneNumber}`,
  );

  // ✅ Minimal request-shape validation only
  if (!phoneNumber) {
    throw new BadRequestException('Phone number must be required');
  }

    if (!businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    this.logger.log(`POST /getOrCreate => ${phoneNumber}`);

    try {
      const conv = await this.conversationService.getOrCreateConversation(
        phoneNumber,
        businessId,
        customerName,
      );
      return this.conversationService.maskConversation(conv);
    } catch (error) {
      this.logger.error('getOrCreate failed', error);
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // ---------------------------------------------------------------------
  // FIND BY PHONE
  // ---------------------------------------------------------------------
//   @Get('findByPhone')
// @ApiOperation({ summary: 'Find conversation by phone + businessId' })
// @ApiQuery({ name: 'phone', required: true })
// @ApiQuery({ name: 'businessId', required: true })
// @ApiResponse({ status: 200, description: 'Conversation returned' })
// @ApiResponse({ status: 404, description: 'Conversation not found' })
// async findByPhone(
//   @Query('phone') phone: string,
//   @Query('businessId') businessId: string,
// ) {
//   if (!phone) {
//     throw new BadRequestException('phone is required');
//   }

//   if (!businessId) {
//     throw new BadRequestException('businessId is required');
//   }

  //   try {
  //     const conv = await this.conversationService.findByPhoneNumber(
  //       phone,
  //       businessId,
  //     );

  //     if (!conv) {
  //       throw new HttpException(
  //         `No conversation found for phone=${phone}`,
  //         HttpStatus.NOT_FOUND,
  //       );
  //     }

  //     return this.conversationService.maskConversation(conv);
  //   } catch (error) {
  //     this.logger.error('findByPhone failed', error);
  //     throw error;
  //   }
  // }
}
