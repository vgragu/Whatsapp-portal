import {
  Injectable,
  Logger,
  ConflictException,
  BadRequestException,
  NotFoundException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConversationDto } from './dto/create-conversation.dto';
import { UpdateConversationDto } from './dto/update-conversation.dto';
import { Prisma } from '@prisma/client';
import { ConversationStatus, Role } from '@prisma/client';

@Injectable()
export class ConversationService {
  private readonly logger = new Logger(ConversationService.name);

  constructor(private readonly prisma: PrismaService) { }

  // -------------------------------------------------------
  // 🔢 NORMALIZE PHONE (INDIA ONLY)
  // -------------------------------------------------------
  normalize(phone: string | null | undefined): string {
    if (!phone) return '';

    let digits = phone.replace(/\D/g, '');

    // 10-digit Indian number → add country code
    if (digits.length === 10) {
      return `91${digits}`;
    }

    // Already with country code (Indian)
    if (digits.length === 12 && digits.startsWith('91')) {
      return digits;
    }

    // Allow international numbers (10-16 digits)
    if (digits.length > 10 && digits.length <= 16) {
      return digits;
    }

    return '';
  }


  // -------------------------------------------------------
  // ✅ FIND BY PHONE + BUSINESS (STRICT)
  // -------------------------------------------------------
  async findByPhoneNumber(phoneNumber: string, businessId: string) {
    if (!phoneNumber) {
      throw new BadRequestException('Phone number is required');
    }

    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }

    const normalized = this.normalize(phoneNumber);

    if (!normalized) {
      throw new BadRequestException('Invalid phone number');
    }

    const conversation = await this.prisma.conversation.findFirst({
      where: {
        phoneNumber: normalized,
        businessId,
      },
    });

    if (!conversation) {
      throw new NotFoundException('Conversation not found');
    }

    return conversation;
  }

  // -------------------------------------------------------
  // ✅ GET OR CREATE CONVERSATION
  // -------------------------------------------------------
  async getOrCreateConversation(
    phoneNumber: string,
    businessId: string,
    customerName?: string,
  ) {
    if (!phoneNumber) {
      throw new BadRequestException('Phone number is required');
    }

    if (!businessId) {
      // ⭐ If businessId is missing, try to resolve it
      if (phoneNumber.startsWith('opp_')) {
        const oppId = phoneNumber.replace('opp_', '');
        const opportunity = await this.prisma.opportunity.findUnique({
          where: { id: oppId },
          include: { tenant: true }, // Assuming there's a relation, if not we find tenant differently
        } as any);

        if (opportunity) {
          // If no direct relation, find by ID
          const tId = (opportunity as any).tenantId;
          const tenant = await this.prisma.tenant.findUnique({ where: { id: tId } });
          const resolvedBizId = tenant?.businessId;
          if (resolvedBizId) {
            return this.getOrCreateConversation(phoneNumber, resolvedBizId, opportunity.customerName);
          }
        }
      }

      // Fallback: try to find any existing conversation for this phone
      const existing = await this.prisma.conversation.findFirst({
        where: { phoneNumber: this.normalize(phoneNumber) }
      });
      if (existing) {
        return this.getOrCreateConversation(phoneNumber, existing.businessId, customerName);
      }

      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    // ⭐ Handle "virtual" IDs from frontend (opp_ID)
    if (phoneNumber.startsWith('opp_')) {
      const oppId = phoneNumber.replace('opp_', '');
      const opportunity = await this.prisma.opportunity.findUnique({
        where: { id: oppId },
      });

      if (!opportunity) {
        throw new HttpException('Opportunity not found', HttpStatus.NOT_FOUND);
      }

      // Decrypt and normalize phone
      const rawPhone = this.decryptPhone(opportunity.customerMobile);
      const normalized = this.normalize(rawPhone);

      // Recursive call with real phone number
      return this.getOrCreateConversation(normalized, businessId, opportunity.customerName);
    }

    const normalized = this.normalize(phoneNumber);

    const tenant = await this.findTenant(businessId);
    const resolvedBizId = tenant?.id || businessId;

    let conv = await this.prisma.conversation.findFirst({
      where: {
        phoneNumber: normalized,
        businessId: resolvedBizId,
      },
    });

    if (!conv) {
      return this.prisma.conversation.create({
        data: {
          customerId: normalized,
          customerName: customerName ?? normalized,
          phoneNumber: normalized,
          businessId: resolvedBizId,
          status: 'OPEN',
        },
      });
    }

    // update name if missing
    if (!conv.customerName && customerName) {
      conv = await this.prisma.conversation.update({
        where: { id: conv.id },
        data: { customerName },
      });
    }

    return conv;
  }

  // -------------------------------------------------------
  // ✅ CREATE MANUALLY (PORTAL)
  // -------------------------------------------------------
  async create(dto: CreateConversationDto) {
    const normalized = this.normalize(dto.phoneNumber);

    if (!normalized) {
      throw new BadRequestException('Invalid phone number');
    }

    const existing = await this.prisma.conversation.findFirst({
      where: {
        phoneNumber: normalized,
        businessId: dto.businessId,
      },
    });

    if (existing) {
      throw new ConflictException(
        'Conversation already exists for this number',
      );
    }

    try {
      return await this.prisma.conversation.create({
        data: {
          customerId: normalized,
          customerName: dto.customerName ?? normalized,
          phoneNumber: normalized,
          businessId: dto.businessId,
          status: dto.status ?? 'OPEN',
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Conversation already exists');
      }
      throw error;
    }
  }

  // -------------------------------------------------------
  // ✅ FIND ALL FOR BUSINESS (FROM OPPORTUNITIES)
  // -------------------------------------------------------
  async findAll(
    businessId: string,
    phoneNumber?: string,
    userRole?: string,
    userEmail?: string,
  ) {
    if (!businessId) {
      throw new HttpException('businessId is required', HttpStatus.BAD_REQUEST);
    }

    // 0. Resolve Tenant robustly
    const tenant = await this.findTenant(businessId);

    const resolvedBizId = tenant?.id || businessId;

    // 1. Fetch Conversations for this business
    let convWhere: any = { businessId: resolvedBizId };
    if (phoneNumber) {
      convWhere.phoneNumber = this.normalize(phoneNumber);
    }

    const conversations = await this.prisma.conversation.findMany({
      where: convWhere,
      orderBy: { updatedAt: 'desc' },
      include: {
        AgentAssignment: true,
      }
    });

    // 2. Fetch Opportunities for this business to merge metadata
    let oppWhere: any = { tenantId: tenant?.id };
    if (userRole === 'PRESALES' || userRole === 'SALES' || userRole === 'AGENT') {
      oppWhere.assignedAgent = userEmail;
    }

    const opportunities = await this.prisma.opportunity.findMany({
      where: oppWhere,
    });

    // 3. Map Conversations for faster lookup (normalized phone -> conv)
    const activeConvMap = new Map();
    conversations.forEach(c => activeConvMap.set(c.phoneNumber, c));

    // 4. Build Results starting from Opportunities (to ensure all leads are shown)
    const processedConvIds = new Set<string>();
    const results: any[] = [];

    opportunities.forEach(opp => {
      let norm = '';
      try {
        const phone = opp.customerMobile ? this.decryptPhone(opp.customerMobile) : '';
        norm = this.normalize(phone);
      } catch (e) { }

      const conv = norm ? activeConvMap.get(norm) : null;
      if (conv) processedConvIds.add(conv.id);

      results.push({
        businessId, // Ensure businessId is always here
        ...conv,
        phoneNumber: norm,
        opportunityId: opp.opportunityId,
        opportunityName: opp.opportunityName,
        opportunityStage: opp.opportunityStage,
        assignedAgent: opp.assignedAgent,
        company: opp.company,
        country: opp.country,
        customerName: this.getSafeName(opp.customerName || conv?.customerName, norm),
        status: this.mapStageToStatus(opp.opportunityStage),
        lastMessage: conv?.content || '',
        lastMessageTime: conv?.updatedAt || opp.updatedAt,
        unreadCount: 0,
        id: conv?.id || `opp_${opp.id}`, // ensure persistent virtual ID if no conv
      });
    });

    // 5. For ADMIN/MANAGER: Add lone conversations (those not linked to any opportunity)
    if (userRole === 'ADMIN' || userRole === 'MANAGER') {
      conversations.forEach(conv => {
        if (!processedConvIds.has(conv.id)) {
          results.push({
            ...conv,
            phoneNumber: conv.phoneNumber,
            customerName: this.getSafeName(conv.customerName, conv.phoneNumber),
          });
        }
      });
    }

    // Sort by latest activity
    return results.sort((a, b) => {
      const timeA = new Date(a.lastMessageTime || a.updatedAt || 0).getTime();
      const timeB = new Date(b.lastMessageTime || b.updatedAt || 0).getTime();
      return timeB - timeA;
    });
  }

  maskConversation(conv: any) {
    if (!conv) return conv;
    return {
      ...conv,
      phoneNumber: conv.phoneNumber,
      customerName: this.getSafeName(conv.customerName, conv.phoneNumber),
    };
  }

  async findTenant(idOrBizId: string) {
    if (!idOrBizId) return null;

    // Check by ID if it's a valid Mongo ID
    if (idOrBizId.length === 24) {
      const tenant = await this.prisma.tenant.findUnique({ where: { id: idOrBizId } });
      if (tenant) return tenant;
    }

    // Otherwise check by businessId
    return await this.prisma.tenant.findFirst({
      where: { businessId: idOrBizId }
    });
  }

  private getSafeName(name: string | null | undefined, norm: string): string {
    const fallback = '********' + (norm ? norm.slice(-2) : '');
    if (!name) return fallback;

    // If name is just numbers (phone number), mask it
    const clean = name.replace(/\D/g, '');
    if (clean.length >= 10 && (name.startsWith('+') || name.match(/^[0-9+ ]+$/))) {
      return fallback;
    }

    return name;
  }

  // -------------------------------------------------------
  // HELPER: Decrypt Phone
  // -------------------------------------------------------
  private decryptPhone(encrypted: string): string {
    try {
      const { decrypt } = require('../../utils/crypto');
      return decrypt(encrypted);
    } catch (e) {
      return '';
    }
  }

  // -------------------------------------------------------
  // HELPER: Map Opportunity Stage to Conversation Status
  // -------------------------------------------------------
  private mapStageToStatus(stage: string): ConversationStatus {
    if (!stage) return ConversationStatus.OPEN;

    const stageLower = stage.toLowerCase();
    if (
      stageLower.includes('closed') ||
      stageLower.includes('won') ||
      stageLower.includes('lost')
    ) {
      return ConversationStatus.CLOSED;
    }
    if (stageLower.includes('assigned') || stageLower.includes('contact')) {
      return ConversationStatus.ASSIGNED;
    }
    return ConversationStatus.OPEN;
  }

  // -------------------------------------------------------
  // ✅ FIND ONE BY ID
  // -------------------------------------------------------
  async findOne(id: string) {
    // ⭐ Handle "virtual" IDs for leads that haven't messaged yet
    if (id.startsWith('opp_')) {
      const oppId = id.replace('opp_', '');
      const opportunity = await this.prisma.opportunity.findUnique({
        where: { id: oppId },
      });

      if (!opportunity) {
        throw new HttpException('Opportunity not found', HttpStatus.NOT_FOUND);
      }

      // Decrypt phone
      const rawPhone = this.decryptPhone(opportunity.customerMobile);
      const normalized = this.normalize(rawPhone);

      // Resolve businessId from tenant
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: opportunity.tenantId || '' },
      });

      // Return a partial Conversation object that the controller can use
      return {
        id: id,
        phoneNumber: normalized,
        businessId: tenant?.businessId || '',
        customerName: opportunity.customerName,
      } as any;
    }

    const conv = await this.prisma.conversation.findUnique({
      where: { id },
    });

    if (!conv) {
      throw new NotFoundException('Conversation not found');
    }

    return conv;
  }

  // -------------------------------------------------------
  // ✅ UPDATE
  // -------------------------------------------------------
  async update(id: string, dto: UpdateConversationDto) {
    return this.prisma.conversation.update({
      where: { id },
      data: dto,
    });
  }

  // -------------------------------------------------------
  // ✅ TOUCH (UPDATE TIMESTAMP)
  // -------------------------------------------------------
  async touch(id: string) {
    return this.prisma.conversation.update({
      where: { id },
      data: { updatedAt: new Date() },
    });
  }

  // -------------------------------------------------------
  // ✅ DELETE
  // -------------------------------------------------------
  async remove(id: string) {
    try {
      return await this.prisma.conversation.delete({
        where: { id },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Conversation not found');
      }
      throw error;
    }
  }
}
