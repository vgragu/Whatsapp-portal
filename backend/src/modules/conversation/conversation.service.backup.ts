import {
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';

@Injectable()
export class ConversationService {
  private readonly logger = new Logger(ConversationService.name);

  constructor(private readonly prisma: PrismaService) {}

  // -------------------------------------------------------
  // NORMALIZE PHONE
  // -------------------------------------------------------
  normalize(phone: string | null | undefined): string {
    if (!phone) return '';
    let n = phone.replace(/\D/g, '');
    if (n.startsWith('91') && n.length > 10) n = n.substring(2);
    return n.slice(-10);
  }

  // -------------------------------------------------------
  // ⭐ SAFE: FIND CONVERSATION BY PHONE + BUSINESS
  // -------------------------------------------------------
  async findByPhoneNumber(phoneNumber: string, businessId: string) {
    const normalized = this.normalize(phoneNumber);
    if (!normalized || !businessId) return null;

    return await this.prisma.conversation.findFirst({
      where: {
        phoneNumber: normalized,
        businessId,
      },
    });
  }

  // -------------------------------------------------------
  // ⭐ GET OR CREATE CONVERSATION (Webhook + Frontend)
  // -------------------------------------------------------
  async getOrCreateConversation(
    phoneNumber: string,
    businessId: string,
    customerName?: string,
  ) {
    if (!phoneNumber) {
      throw new HttpException('phoneNumber is required', HttpStatus.BAD_REQUEST);
    }

    if (!businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    const normalized = this.normalize(phoneNumber);

    let conv = await this.prisma.conversation.findFirst({
      where: {
        phoneNumber: normalized,
        businessId,
      },
    });

    // Create new conversation
    if (!conv) {
      conv = await this.prisma.conversation.create({
        data: {
          customerId: normalized,
          customerName: customerName ?? normalized,
          phoneNumber: normalized,
          businessId,
          status: 'OPEN',
        },
      });
      return conv;
    }

    // Update customerName only if empty
    if (!conv.customerName && customerName) {
      conv = await this.prisma.conversation.update({
        where: { id: conv.id },
        data: { customerName },
      });
    }

    return conv;
  }

  // -------------------------------------------------------
  // CREATE MANUALLY
  // -------------------------------------------------------
  async create(dto: CreateConversationDto) {
    if (!dto.phoneNumber) {
      throw new HttpException('phoneNumber is required', HttpStatus.BAD_REQUEST);
    }
    if (!dto.businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    const normalized = this.normalize(dto.phoneNumber);

    return await this.prisma.conversation.create({
      data: {
        customerId: normalized,
        customerName: dto.customerName ?? normalized,
        phoneNumber: normalized,
        businessId: dto.businessId,
        status: dto.status,
      },
    });
  }

  // -------------------------------------------------------
  // FIND ALL FOR TENANT
  // -------------------------------------------------------
  async findAll(businessId: string, phoneNumber?: string) {
    if (!businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    const normalized = this.normalize(phoneNumber);

    return await this.prisma.conversation.findMany({
      where: {
        businessId,
        ...(phoneNumber ? { phoneNumber: normalized } : {}),
      },
    });
  }

  // -------------------------------------------------------
  // FIND ONE BY ID
  // -------------------------------------------------------
  async findOne(id: string) {
    const conv = await this.prisma.conversation.findUnique({
      where: { id },
    });

    if (!conv) {
      throw new HttpException('Conversation not found', HttpStatus.NOT_FOUND);
    }

    return conv;
  }

  // -------------------------------------------------------
  // UPDATE
  // -------------------------------------------------------
  async update(id: string, dto: UpdateConversationDto) {
    return await this.prisma.conversation.update({
      where: { id },
      data: dto,
    });
  }

  // -------------------------------------------------------
  // DELETE
  // -------------------------------------------------------
  async remove(id: string) {
    return await this.prisma.conversation.delete({
      where: { id },
    });
  }
}
