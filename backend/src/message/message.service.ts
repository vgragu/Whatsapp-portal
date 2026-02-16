import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { CreateMessageDto } from './dto/create-message.dto';
import { UpdateMessageDto } from './dto/update-message.dto';

@Injectable()
export class MessageService {
  private readonly logger = new Logger(MessageService.name);

  constructor(private readonly prisma: PrismaService) { }

  // -------------------------------
  // COMMON VALIDATION
  // -------------------------------
  private async ensureConversation(conversationId: string) {
    const exists = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!exists) {
      throw new NotFoundException('Conversation not found');
    }
  }

  

  // -------------------------------
  // CREATE MESSAGE
  // -------------------------------
  async create(conversationId: string, dto: CreateMessageDto) {
    // ------------------------------
    // VALIDATE ObjectId FORMAT FIRST
    // ------------------------------
    if (!/^[0-9a-fA-F]{24}$/.test(conversationId)) {
      throw new NotFoundException('Conversation not found');
    }

    // ------------------------------
    // CHECK CONVERSATION EXISTS
    // ------------------------------
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // ------------------------------
    // NORMALIZE INPUT (IMPORTANT)
    // ------------------------------
    // ------------------------------
    // NORMALIZE INPUT (FIXED)
    // ------------------------------
    const content =
      typeof dto.content === 'string' ? dto.content.trim() : undefined;

    const mediaUrl =
      typeof dto.mediaUrl === 'string' ? dto.mediaUrl.trim() : undefined;

    const mediaId =
      typeof dto.mediaId === 'string' ? dto.mediaId.trim() : undefined;


    const hasContent = !!content;
    const hasMedia = !!mediaUrl || !!mediaId;
    const isTemplate = dto.mediaType === "template";


    // 📍 LOCATION SUPPORT
const hasLocation =
  dto.mediaType === 'location' &&
  typeof (dto as any).latitude === 'number' &&
  typeof (dto as any).longitude === 'number';


    if (!hasContent && !hasMedia && !hasLocation && !isTemplate) {
  throw new BadRequestException(
    'Either message content, media, location, or template is required',
  );
}


    // ------------------------------
    // CREATE MESSAGE
    // ------------------------------
    const saved = await this.prisma.message.create({
      data: {
        conversationId,
        whatsappMessageId: dto.whatsappMessageId || null, // 🔥 REQUIRED
        content: hasContent ? content : null,
        direction: dto.direction,
        senderId: dto.senderId,

        mediaUrl: mediaUrl || null,
        mediaId: mediaId || null,
        mediaType: dto.mediaType || null,
        filename: dto.filename || null,
        latitude: hasLocation ? (dto as any).latitude : null,
        longitude: hasLocation ? (dto as any).longitude : null,
        locationName: hasLocation ? (dto as any).locationName : null,
        locationAddress: hasLocation ? (dto as any).locationAddress : null,
      },
    });

    // 🔥 TOUCH CONVERSATION TIMESTAMP
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    });

    return saved;
  }



  // -------------------------------
  // GET ALL MESSAGES (OLD → NEW)
  // -------------------------------
  async findAll(conversationId: string) {
    // ------------------------------
    // 1️⃣ HANDLE VIRTUAL IDs (opp_...)
    // ------------------------------
    if (conversationId.startsWith('opp_')) {
      this.logger.log(`Virtual ID detected (${conversationId}), returning empty messages.`);
      return [];
    }

    // ------------------------------
    // 2️⃣ VALIDATE ObjectId FORMAT
    // ------------------------------
    if (!/^[0-9a-fA-F]{24}$/.test(conversationId)) {
      this.logger.warn(`Invalid CID format: ${conversationId}`);
      return []; // Return empty instead of 404 to prevent frontend Axios crashes
    }

    // ------------------------------
    // CHECK CONVERSATION EXISTS
    // ------------------------------
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { id: true },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    // ------------------------------
    // FETCH MESSAGES
    // ------------------------------
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });



    return messages;
  }


  // -------------------------------
  // GET ONE MESSAGE
  // -------------------------------
  async findOne(conversationId: string, messageId: string) {
    // ------------------------------
    // VALIDATE ObjectId FORMAT
    // ------------------------------
    if (
      !/^[0-9a-fA-F]{24}$/.test(conversationId) ||
      !/^[0-9a-fA-F]{24}$/.test(messageId)
    ) {
      throw new NotFoundException('Message not found');
    }

    // ------------------------------
    // FIND MESSAGE (SCOPED TO CONVERSATION)
    // ------------------------------
    const message = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    return message;
  }


  // -------------------------------
  // UPDATE MESSAGE
  // -------------------------------
  async update(
    conversationId: string,
    messageId: string,
    dto: UpdateMessageDto,
  ) {
    // ------------------------------
    // VALIDATE ObjectId FORMAT
    // ------------------------------
    if (
      !/^[0-9a-fA-F]{24}$/.test(conversationId) ||
      !/^[0-9a-fA-F]{24}$/.test(messageId)
    ) {
      throw new NotFoundException('Message not found');
    }

    // ------------------------------
    // CHECK MESSAGE EXISTS
    // ------------------------------
    const message = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
      },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    // ------------------------------
    // UPDATE MESSAGE
    // ------------------------------
    return this.prisma.message.update({
      where: { id: messageId },
      data: dto,
    });
  }

  // -------------------------------
  // DELETE MESSAGE
  // -------------------------------
  async remove(conversationId: string, messageId: string) {
    // ------------------------------
    // VALIDATE ObjectId FORMAT
    // ------------------------------
    if (
      !/^[0-9a-fA-F]{24}$/.test(conversationId) ||
      !/^[0-9a-fA-F]{24}$/.test(messageId)
    ) {
      throw new NotFoundException('Message not found');
    }

    // ------------------------------
    // CHECK MESSAGE EXISTS
    // ------------------------------
    const message = await this.prisma.message.findFirst({
      where: {
        id: messageId,
        conversationId,
      },
      select: { id: true },
    });

    if (!message) {
      throw new NotFoundException('Message not found');
    }

    // ------------------------------
    // DELETE MESSAGE
    // ------------------------------
    await this.prisma.message.delete({
      where: { id: messageId },
    });

    return { success: true };
  }

}
