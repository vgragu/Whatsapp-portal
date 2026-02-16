import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { CreateTwowayDto } from './dto/create-twoway.dto';
import { UpdateTwowayDto } from './dto/update-twoway.dto';
import { PrismaService } from '../prisma/prisma.service';
import { ConversationStatus, MessageDirection } from '@prisma/client';

@Injectable()
export class TwowayService {
  private readonly logger = new Logger(TwowayService.name);

  constructor(private readonly prisma: PrismaService) { }

  // Normalize phone number
  normalize(phone: string | undefined | null): string {
    if (!phone) return '';
    let p = phone.toString().replace(/\D/g, '');

    // 10-digit Indian number → add country code
    if (p.length === 10) {
      return `91${p}`;
    }

    // Already with country code (Indian) or International
    // Allow 10-16 digits
    if (p.length >= 10 && p.length <= 16) {
      return p;
    }

    // Fallback for short codes/tests
    return p;
  }

  // ------------------------------------------------------------
  // CREATE NEW CONVERSATION WITH FIRST MESSAGE
  // ------------------------------------------------------------
  async create(createTwowayDto: CreateTwowayDto) {
    try {
      const normalizedPhone = this.normalize(createTwowayDto.phoneNumber);

      if (!normalizedPhone) {
        throw new HttpException('Invalid phone number', HttpStatus.BAD_REQUEST);
      }

      // ✅ BUSINESS ID MANDATORY
      if (!createTwowayDto.businessId) {
        throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
      }

      this.logger.log(`Creating conversation for ${normalizedPhone}`);

      const conversation = await this.prisma.conversation.create({
        data: {
          customerId: normalizedPhone,
          customerName: createTwowayDto.customerName || normalizedPhone,
          phoneNumber: normalizedPhone,
          businessId: createTwowayDto.businessId,  // 🔥 NEVER NULL
          status: ConversationStatus.OPEN,

          messages: {
            create: {
              content: createTwowayDto.content,
              direction: createTwowayDto.direction as MessageDirection,
              senderId: createTwowayDto.agentId || normalizedPhone,
            },
          },
        },
        include: { messages: true },
      });

      this.logger.log(`Conversation created: ${conversation.id}`);
      return conversation;

    } catch (e) {
      this.logger.error('Failed to create conversation', e);
      throw new HttpException(
        e?.message || 'Unable to insert data',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  // ------------------------------------------------------------
  // FIND ALL
  // ------------------------------------------------------------
  async findAll() {
    try {
      return await this.prisma.conversation.findMany({
        include: { messages: true },
      });
    } catch (e) {
      this.logger.error('Failed to fetch conversations', e);
      throw new HttpException(e.message, HttpStatus.BAD_GATEWAY);
    }
  }

  // ------------------------------------------------------------
  // FIND ONE
  // ------------------------------------------------------------
  async findOne(id: string) {
    try {
      const conversation = await this.prisma.conversation.findUnique({
        where: { id },
        include: { messages: true },
      });

      if (!conversation)
        throw new HttpException('Conversation not found', HttpStatus.NOT_FOUND);

      return conversation;
    } catch (e) {
      this.logger.error('Failed to fetch conversation', e);
      throw new HttpException(e.message, HttpStatus.BAD_GATEWAY);
    }
  }

  // ------------------------------------------------------------
  // UPDATE
  // ------------------------------------------------------------
  async update(id: string, dto: UpdateTwowayDto) {
    try {
      return await this.prisma.conversation.update({
        where: { id },
        data: dto,
        include: { messages: true },
      });
    } catch (e) {
      this.logger.error('Failed to update conversation', e);
      throw new HttpException(e.message, HttpStatus.BAD_GATEWAY);
    }
  }

  // ------------------------------------------------------------
  // DELETE
  // ------------------------------------------------------------
  async remove(id: string) {
    try {
      return await this.prisma.conversation.delete({
        where: { id },
      });
    } catch (e) {
      this.logger.error('Failed to delete conversation', e);
      throw new HttpException(e.message, HttpStatus.BAD_GATEWAY);
    }
  }
}
