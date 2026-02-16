import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class ContactsService {
  constructor(private prisma: PrismaService) {}

  private async validateObjectId(
    id: string,
    label: string,
    checkDbModel?: 'contact' | 'tenant',
  ) {
    if (!id) {
      throw new NotFoundException(`${label} not found`);
    }
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException(`Invalid ${label}: ${id}`);
    }
    if (checkDbModel) {
      let count = 0;
      const where: any = {};

      if (checkDbModel === 'contact') {
        where.id = id;
        where.OR = [{ deletedAt: null }, { deletedAt: { isSet: false } }];
        count = await this.prisma.contact.count({ where });
      } else if (checkDbModel === 'tenant') {
        // Tenant usually doesn't have soft delete based on schema review, checking ID only
        where.id = id;
        count = await this.prisma.tenant.count({ where });
      }

      if (count === 0) {
        throw new NotFoundException(`${label} not found`);
      }
    }
  }

  // CREATE
  async create(createContactDto: CreateContactDto) {
    const { businessId, ...rest } = createContactDto as any;
    if (businessId)
      await this.validateObjectId(businessId, 'Business ID', 'tenant');
    const data: Prisma.ContactCreateInput = {
      ...rest,
      ...(businessId ? { business: { connect: { id: businessId } } } : {}),
    };

    return this.prisma.contact.create({ data });
  }
  // READ ALL
  async findAll(tenant: string) {
    await this.validateObjectId(tenant, 'Tenant ID', 'tenant');
    return this.prisma.contact.findMany({
      where: {
        businessId: tenant,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      } as any,
    });
  }

  // READ ONE (by id)
  async findOne(id: string) {
    await this.validateObjectId(id, 'Contact ID', 'contact');
    return this.prisma.contact.findFirst({
      where: {
        id,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      } as any,
      include: { groups: true },
    });
  }

  // UPDATE
  async update(id: string, updateContactDto: UpdateContactDto) {
    await this.validateObjectId(id, 'Contact ID', 'contact');
    return this.prisma.contact.update({
      where: { id },
      data: updateContactDto,
    });
  }

  // DELETE
  async remove(id: string) {
    await this.validateObjectId(id, 'Contact ID', 'contact');
    return this.prisma.contact.update({
      where: { id },
      data: { deletedAt: new Date() } as any,
    });
  }
}
