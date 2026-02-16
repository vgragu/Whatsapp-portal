import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { CreateBotDto } from './dto/create-bot.dto';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/library';
@Injectable()
export class BotService {
  constructor(private prisma: PrismaService) { }
  async create(createBotDto: CreateBotDto, userId: string) {
    const { name, tenantId, status = false } = createBotDto;

    if (!tenantId?.trim()) {
      throw new BadRequestException('Tenant ID is required.');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(tenantId)) {
      throw new BadRequestException('Invalid Tenant ID.');
    }

    const isValidTenant = await this.prisma.tenant.findFirst({ where: { id: tenantId } });
    if (!isValidTenant) {
      throw new BadRequestException('Invalid Tenant ID.');
    }

    if (!name?.trim()) {
      throw new BadRequestException('Bot name is required.');
    }

    if (name.length > 30) {
      throw new BadRequestException('Bot name cannot exceed 30 characters.');
    }

    const existingActiveBot = await this.prisma.bot.findFirst({
      where: {
        tenantId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
      },
    });

    if (existingActiveBot) {
      throw new BadRequestException(
        'A bot already exists for this tenant.',
      );
    }

    try {
      return await this.prisma.bot.create({
        data: {
          name,
          tenantId,
          status,
          createdById: userId,
          updatedById: userId,
        },
      });
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException('Duplicate data error.');
      }
      throw error;
    }
  }
  async findAll(tenantId?: string) {
    if (!tenantId) {
      throw new BadRequestException('Invalid Tenant ID.');
    }
    if (!/^[0-9a-fA-F]{24}$/.test(tenantId)) {
      throw new BadRequestException(`Invalid Tenant ID.`);
    }
    const bots = await this.prisma.bot.findMany({
      where: {
        tenantId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
      },
      include: {
        flows: {
          where: { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] },
          orderBy: { createdAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return bots;
  }
  async findOne(id: string) {
    if (!id) {
      throw new BadRequestException('Bot ID is required.');
    }
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException(`Invalid Bot ID.`);
    }
    const bot = await this.prisma.bot.findFirst({
      where: {
        id,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
      },
      include: {
        flows: {
          where: { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] }
        },
        tenant: true
      },
    });
    if (!bot) {
      throw new NotFoundException(`Bot with ID "${id}" not found.`);
    }
    return bot;
  }

  async update(id: string, data: { name?: string; status?: boolean }, userId: string) {
    if (!id) {
      throw new BadRequestException('Bot ID is required.');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException(`Invalid Bot ID.`);
    }

    const existing = await this.prisma.bot.findFirst({ where: { id, OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] } });
    if (!existing) {
      throw new NotFoundException(`Bot with ID "${id}" not found.`);
    }

    const allowedFields = ['name', 'status'];
    const invalidFields = Object.keys(data).filter(
      (key) => !allowedFields.includes(key),
    );

    if (invalidFields.length > 0) {
      throw new BadRequestException(
        `Invalid fields in request: ${invalidFields.join(', ')}`,
      );
    }

    // const isUpdatingOnlyStatus =
    //   Object.keys(data).length === 1 && 'status' in data;

    // if (!existing.status && !isUpdatingOnlyStatus) {
    //   throw new BadRequestException(
    //     'Inactive bots cannot be updated.First Activate the bot and update other fields later.',
    //   );
    // }

    if (data.name !== undefined) {
      const name = data.name.trim();

      if (!name) {
        throw new BadRequestException('Bot name cannot be empty.');
      }

      if (name.length > 30) {
        throw new BadRequestException('Bot name cannot exceed 30 characters.');
      }

      data.name = name;
    }

    try {
      return await this.prisma.bot.update({
        where: { id },
        data: {
          ...data,
          updatedById: userId,
        },
      });
    } catch (error) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException('Duplicate data error.');
      }
      throw error;
    }
  }

  async remove(id: string) {
    if (!id) {
      throw new BadRequestException('Bot ID is required.');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException(`Invalid Bot ID.`);
    }

    const existing = await this.prisma.bot.findFirst({ where: { id, OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] } });
    if (!existing) {
      throw new NotFoundException(`Bot with ID "${id}" not found.`);
    }

    return this.prisma.bot.update({
      where: { id },
      data: { deletedAt: new Date() }
    });
  }
}