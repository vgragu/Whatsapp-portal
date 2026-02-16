import {
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCampaignContactDto } from './dto/create-campaign-contact.dto';
import { UpdateCampaignContactDto } from './dto/update-campaign-contact.dto';
import { BulkAddCampaignContactDto } from './dto/bulk-add-campaign-contact.dto';

@Injectable()
export class CampaignContactsService {
  constructor(private readonly prisma: PrismaService) {}

  // ✅ Create single subscriber
  async create(dto: CreateCampaignContactDto) {
    try {
      const existing = await this.prisma.campaignContact.findFirst({
        where: { campaignId: dto.campaignId, contactId: dto.contactId },
      });

      if (existing) {
        throw new BadRequestException(
          'This contact is already subscribed to the campaign',
        );
      }

      return await this.prisma.campaignContact.create({
        data: {
          campaignId: dto.campaignId,
          contactId: dto.contactId,
          status: dto.status ?? 'pending',
          lastSentAt: dto.lastSentAt ?? null,
        },
      });
    } catch (error) {
      console.error('❌ Error creating campaign contact:', error);
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Failed to create campaign contact');
    }
  }

  // ✅ Bulk add campaign contacts (MongoDB-safe)
  async bulkAdd(campaignId: string, dto: BulkAddCampaignContactDto) {
    try {
      if (!dto.contactIds || dto.contactIds.length === 0) {
        throw new BadRequestException('No contact IDs provided');
      }

      // 🔹 Find existing contacts to avoid duplicates
      const existingContacts = await this.prisma.campaignContact.findMany({
        where: {
          campaignId,
          contactId: { in: dto.contactIds },
        },
        select: { contactId: true },
      });

      const existingIds = new Set(existingContacts.map((c) => c.contactId));
      const newContacts = dto.contactIds
        .filter((id) => !existingIds.has(id))
        .map((contactId) => ({
          campaignId,
          contactId,
          status: 'pending',
          lastSentAt: null,
        }));

      if (newContacts.length === 0) {
        return { message: 'No new contacts to add', addedCount: 0 };
      }

      const result = await this.prisma.campaignContact.createMany({ data: newContacts });

      return {
        message: 'Bulk add completed successfully',
        addedCount: result.count,
        totalProcessed: dto.contactIds.length,
      };
    } catch (error) {
      console.error('❌ Error bulk adding campaign contacts:', error);
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException('Failed to bulk add campaign contacts');
    }
  }

  // ✅ Fetch all campaign contacts
  async findAll() {
    try {
      return await this.prisma.campaignContact.findMany({
        include: {
          campaign: { select: { id: true, name: true, status: true } },
          contact: { select: { id: true, phone: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      console.error('❌ Error fetching campaign contacts:', error);
      throw new InternalServerErrorException('Failed to fetch campaign contacts');
    }
  }

  // ✅ Fetch a single contact
  async findOne(id: string) {
    try {
      const contact = await this.prisma.campaignContact.findUnique({
        where: { id },
        include: {
          campaign: { select: { id: true, name: true } },
          contact: { select: { id: true, phone: true, firstName: true, lastName: true } },
        },
      });

      if (!contact) throw new NotFoundException('Campaign contact not found');
      return contact;
    } catch (error) {
      console.error('❌ Error fetching campaign contact:', error);
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to fetch campaign contact');
    }
  }

  // ✅ Fetch all contacts for a campaign
  async findByCampaign(campaignId: string) {
    try {
      return await this.prisma.campaignContact.findMany({
        where: { campaignId },
        include: {
          contact: { select: { id: true, phone: true, firstName: true, lastName: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      console.error('❌ Error fetching campaign contacts by campaign:', error);
      throw new InternalServerErrorException(
        'Failed to fetch campaign contacts for this campaign',
      );
    }
  }

  // ✅ Update subscriber (status / lastSentAt)
  async update(id: string, dto: UpdateCampaignContactDto) {
    try {
      const existing = await this.prisma.campaignContact.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Campaign contact not found');

      return await this.prisma.campaignContact.update({
        where: { id },
        data: {
          status: dto.status ?? existing.status,
          lastSentAt: dto.lastSentAt ? new Date(dto.lastSentAt) : existing.lastSentAt,
        },
      });
    } catch (error) {
      console.error('❌ Error updating campaign contact:', error);
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to update campaign contact');
    }
  }

  // ✅ Delete a subscriber
  async remove(id: string) {
    try {
      const existing = await this.prisma.campaignContact.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Campaign contact not found');

      await this.prisma.campaignContact.delete({ where: { id } });
      return { message: 'Campaign contact deleted successfully' };
    } catch (error) {
      console.error('❌ Error deleting campaign contact:', error);
      if (error instanceof NotFoundException) throw error;
      throw new InternalServerErrorException('Failed to delete campaign contact');
    }
  }
}
