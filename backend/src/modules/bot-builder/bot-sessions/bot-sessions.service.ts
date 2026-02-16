import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateBotSessionDto } from './dto/create-bot-session.dto';
import { UpdateBotSessionDto } from './dto/update-bot-session.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class BotSessionsService {
  constructor(private readonly prisma: PrismaService) { }

  async getOrCreateSession(createBotSessionDto: CreateBotSessionDto) {
    let session = await this.prisma.botSession.findFirst({
      where: {
        userId: createBotSessionDto.userId,
        botId: createBotSessionDto.botId,
        expiresAt: { gt: new Date() },
      },
      include: { bot: true },
    });

    if (!session) {
      session = await this.prisma.botSession.create({
        data: {
          userId: createBotSessionDto.userId,
          botId: createBotSessionDto.botId,
          botFlowId: createBotSessionDto.botFlowId,
          currentNode: createBotSessionDto.currentNode || null,
          context: (createBotSessionDto.context as any) || {},
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        } as any,
        include: { bot: true },
      }) as any;
    }

    return session;
  }

  async findActiveSession(userId: string, businessId: any) {
    const bot = await this.prisma.bot.findFirst({
      where: {
        tenantId: businessId
      }
    })
    return this.prisma.botSession.findFirst({
      where: {
        userId: userId,
        botId: bot?.id,
        expiresAt: { gt: new Date() },
      },
      include: { bot: true },
      orderBy: { updatedAt: 'desc' },
    });
  }


  async findAll() {
    return this.prisma.botSession.findMany({
      include: { bot: true },
    });
  }

  async findOne(id: string) {
    const session = await this.prisma.botSession.findUnique({
      where: { id },
      include: { bot: true },
    });
    if (!session) {
      throw new NotFoundException(`Session with ID ${id} not found`);
    }
    return session;
  }

  async update(id: string, updateBotSessionDto: UpdateBotSessionDto) {
    try {
      return await this.prisma.botSession.update({
        where: { id },
        data: {
          ...updateBotSessionDto,
          context: updateBotSessionDto.context as any,
        },
      });
    } catch {
      throw new NotFoundException(`Session with ID ${id} not found`);
    }
  }

  async remove(id: string) {
    try {
      return await this.prisma.botSession.delete({
        where: { id },
      });
    } catch {
      throw new NotFoundException(`Session with ID ${id} not found`);
    }
  }
}
