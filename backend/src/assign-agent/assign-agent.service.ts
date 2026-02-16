import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { CreateAssignAgentDto } from './dto/create-assign-agent.dto';
import { UpdateAssignAgentDto } from './dto/update-assign-agent.dto';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { ConversationStatus } from '@prisma/client';

@Injectable()
export class AssignAgentService {
  private readonly logger = new Logger(AssignAgentService.name);

  constructor(private readonly prisma: PrismaService) { }

  // Create a new agent assignment
  async create(dto: CreateAssignAgentDto) {
    this.logger.log(`Creating assignment - body: ${JSON.stringify(dto)}`);
    try {
      const { conversationId, agentId } = dto;

      const conversation = await this.prisma.conversation.findFirst({ where: { id: conversationId } });
      if (!conversation) throw new HttpException('Conversation not found', HttpStatus.NOT_FOUND);

      const agent = await this.prisma.user.findFirst({ where: { id: agentId } });
      if (!agent) throw new HttpException('Agent not found', HttpStatus.NOT_FOUND);

      const existing = await this.prisma.agentAssignment.findFirst({ where: { conversationId, agentId } });
      if (existing) throw new HttpException('Agent already assigned', HttpStatus.BAD_REQUEST);

      const assignment = await this.prisma.agentAssignment.create({
        data: { conversationId, agentId },
        include: { agent: true, conversation: true },
      });

      await this.prisma.conversation.update({
        where: { id: conversationId },
        data: { status: ConversationStatus.ASSIGNED },
      });

      this.logger.log(`Assignment created successfully: ${assignment.id}`);
      return assignment;
    } catch (error) {
      this.logger.error('Failed to create assignment', error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }

  // Update an existing assignment
  async update(id: string, dto: UpdateAssignAgentDto) {
    this.logger.log(`Updating assignment ${id} - body: ${JSON.stringify(dto)}`);
    try {
      if (dto.agentId) {
        const agent = await this.prisma.user.findUnique({ where: { id: dto.agentId } });
        if (!agent) throw new HttpException('Agent not found', HttpStatus.NOT_FOUND);
      }

      const updatedAssignment = await this.prisma.agentAssignment.update({
        where: { id },
        data: dto,
        include: { agent: true, conversation: true },
      });

      this.logger.log(`Assignment updated successfully: ${updatedAssignment.id}`);
      return updatedAssignment;
    } catch (error) {
      this.logger.error(`Failed to update assignment ${id}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }

  // Get all assignments
  async findAll() {
    this.logger.log('Fetching all assignments');
    try {
      const assignments = await this.prisma.agentAssignment.findMany({
        include: { agent: true, conversation: true },
      });
      this.logger.log(`Returned ${assignments.length} assignments`);
      return assignments;
    } catch (error) {
      this.logger.error('Failed to fetch assignments', error);
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // Get one assignment by ID
  async findOne(id: string) {
    this.logger.log(`Fetching assignment ${id}`);
    try {
      const assignment = await this.prisma.agentAssignment.findUnique({
        where: { id },
        include: { agent: true, conversation: true },
      });

      if (!assignment) throw new HttpException('Assignment not found', HttpStatus.NOT_FOUND);

      this.logger.log(`Returned assignment: ${assignment.id}`);
      return assignment;
    } catch (error) {
      this.logger.error(`Failed to fetch assignment ${id}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.NOT_FOUND);
    }
  }

  // Remove an assignment
  async remove(id: string) {
    this.logger.log(`Deleting assignment ${id}`);
    try {
      const assignment = await this.prisma.agentAssignment.delete({
        where: { id },
        include: { conversation: true },
      });

      // Optional: reset conversation status if no more assignments
      const remaining = await this.prisma.agentAssignment.findMany({
        where: { conversationId: assignment.conversationId },
      });
      if (remaining.length === 0) {
        await this.prisma.conversation.update({
          where: { id: assignment.conversationId },
          data: { status: ConversationStatus.OPEN },
        });
        this.logger.log(`Conversation ${assignment.conversationId} status reset to OPEN`);
      }

      this.logger.log(`Assignment deleted successfully: ${assignment.id}`);
      return assignment;
    } catch (error) {
      this.logger.error(`Failed to delete assignment ${id}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }
}
