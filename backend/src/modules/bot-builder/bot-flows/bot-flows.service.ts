import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBotFlowDto } from './dto/create-bot-flow.dto';
import { UpdateBotFlowDto } from './dto/update-bot-flow.dto';

@Injectable()
export class BotFlowsService {
  constructor(private prisma: PrismaService) { }

  async create(createBotFlowDto: CreateBotFlowDto, userId: string) {
    if (!createBotFlowDto.botId) {
      throw new BadRequestException('Bot ID is required');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(createBotFlowDto.botId)) {
      throw new BadRequestException('Invalid Bot ID');
    }

    const bot = await this.prisma.bot.findUnique({
      where: { id: createBotFlowDto.botId },
    });

    if (!bot) {
      throw new NotFoundException(
        `Bot with ID ${createBotFlowDto.botId} does not exist`,
      );
    }

    if (!createBotFlowDto.flowName.trim()) {
      throw new BadRequestException('Flow name cannot be empty');
    }

    if (createBotFlowDto.flowName.length > 30) {
      throw new BadRequestException('Flow name cannot exceed 30 characters');
    }

    const existingFlow = await this.prisma.botFlow.findFirst({
      where: {
        botId: createBotFlowDto.botId,
        flowName: createBotFlowDto.flowName,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
      },
    });

    if (existingFlow) {
      throw new ConflictException(
        `A flow with the name "${createBotFlowDto.flowName}" already exists for this bot`,
      );
    }

    const botFlow = await this.prisma.botFlow.create({
      data: {
        ...createBotFlowDto,
        createdById: userId,
        updatedById: userId,
      },
    });

    return {
      message: 'BotFlow created successfully',
      statusCode: 201,
      data: botFlow,
    };
  }

  async findAll(botId: string) {
    if (!botId) {
      throw new BadRequestException('Bot ID is required');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(botId)) {
      throw new BadRequestException('Invalid Bot ID');
    }

    const bot = await this.prisma.bot.findFirst({
      where: {
        id: botId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
      },
      include: {
        flows: {
          where: { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] },
          orderBy: { updatedAt: 'desc' },
          // include: {
          //   triggers: {
          //     where: { OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }] }
          //   },
          // },
        },
      },
    });

    if (!bot) {
      throw new NotFoundException(`Bot with ID ${botId} does not exist`);
    }

    return bot;
  }

  async findOne(id: string) {
    if (!id) {
      throw new BadRequestException('Flow ID is required');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException('Invalid Flow ID');
    }

    const botFlow = await this.prisma.botFlow.findFirst({
      where: {
        id,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
      },
    });

    if (!botFlow) {
      throw new NotFoundException(`BotFlow with ID ${id} does not exist`);
    }

    return this.prisma.botFlow.findUnique({
      where: { id },
      include: { bot: true },
    });
  }

  async update(id: string, updateBotFlowDto: UpdateBotFlowDto, userId: string) {
    if (!id) {
      throw new BadRequestException('Flow ID is required');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException('Invalid Flow ID');
    }

    const botFlow = await this.prisma.botFlow.findUnique({
      where: { id },
    });

    if (!botFlow || botFlow.deletedAt) {
      throw new NotFoundException(`BotFlow with ID ${id} does not exist`);
    }

    if (updateBotFlowDto.flowName !== undefined && !updateBotFlowDto.flowName.trim()) {
      throw new BadRequestException('Flow name cannot be empty');
    }

    if (updateBotFlowDto.flowName !== undefined && updateBotFlowDto.flowName.length > 30) {
      throw new BadRequestException('Flow name cannot exceed 30 characters');
    }

    // Check for duplicate flow name within the same bot (excluding current flow)
    if (updateBotFlowDto.flowName !== undefined) {
      const existingFlow = await this.prisma.botFlow.findFirst({
        where: {
          botId: botFlow.botId,
          flowName: updateBotFlowDto.flowName,
          id: { not: id },
          OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }]
        },
      });

      if (existingFlow) {
        throw new BadRequestException(
          `A flow with the name "${updateBotFlowDto.flowName}" already exists for this bot`,
        );
      }
    }

    await this.prisma.botFlow.update({
      where: { id },
      data: {
        ...updateBotFlowDto,
        updatedById: userId,
      },
    });

    return {
      message: 'BotFlow updated successfully',
      statusCode: 200,
    };
  }

  async remove(id: string) {
    if (!id) {
      throw new BadRequestException('Flow ID is required');
    }

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      throw new BadRequestException('Invalid Flow ID');
    }

    const botFlow = await this.prisma.botFlow.findUnique({
      where: { id },
    });

    if (!botFlow || botFlow.deletedAt) {
      throw new NotFoundException(`BotFlow with ID ${id} does not exist`);
    }

    await this.prisma.botFlow.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return {
      message: 'BotFlow deleted successfully',
      statusCode: 200,
    };
  }
}