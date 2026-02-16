import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Logger,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { AssignAgentService } from './assign-agent.service';
import { CreateAssignAgentDto } from './dto/create-assign-agent.dto';
import { UpdateAssignAgentDto } from './dto/update-assign-agent.dto';

@Controller('assign-agent')
export class AssignAgentController {
  private readonly logger = new Logger(AssignAgentController.name);

  constructor(private readonly assignAgentService: AssignAgentService) {}

  // Assign an agent using conversationId in body
  @Post()
  async create(@Body() dto: CreateAssignAgentDto) {
    this.logger.log(`POST /assign-agent - body: ${JSON.stringify(dto)}`);
    try {
      const assignment = await this.assignAgentService.create(dto);
      this.logger.log(`Agent assignment created: ${assignment.id}`);
      return assignment;
    } catch (error) {
      this.logger.error('Failed to create agent assignment', error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }

  // Assign an agent using conversationId in URL param
  @Post(':conversationId')
  async createByParam(
    @Param('conversationId') conversationId: string,
    @Body() body: { agentId: string }
  ) {
    this.logger.log(`POST /assign-agent/${conversationId} - body: ${JSON.stringify(body)}`);
    try {
      const dto: CreateAssignAgentDto = { conversationId, agentId: body.agentId };
      const assignment = await this.assignAgentService.create(dto);
      this.logger.log(`Agent assignment created: ${assignment.id}`);
      return assignment;
    } catch (error) {
      this.logger.error(`Failed to create agent assignment for conversation ${conversationId}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }

  // Get all assignments
  @Get()
  async findAll() {
    this.logger.log('GET /assign-agent');
    try {
      const assignments = await this.assignAgentService.findAll();
      this.logger.log(`Returned ${assignments.length} assignments`);
      return assignments;
    } catch (error) {
      this.logger.error('Failed to fetch assignments', error);
      throw new HttpException(error.message, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  // Get one assignment by ID
  @Get(':id')
  async findOne(@Param('id') id: string) {
    this.logger.log(`GET /assign-agent/${id}`);
    try {
      const assignment = await this.assignAgentService.findOne(id);
      return assignment;
    } catch (error) {
      this.logger.error(`Failed to fetch assignment with id ${id}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.NOT_FOUND);
    }
  }

  // Update assignment by ID
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateAssignAgentDto) {
    this.logger.log(`PATCH /assign-agent/${id} - body: ${JSON.stringify(dto)}`);
    try {
      const updatedAssignment = await this.assignAgentService.update(id, dto);
      return updatedAssignment;
    } catch (error) {
      this.logger.error(`Failed to update assignment with id ${id}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }

  // Delete assignment by ID
  @Delete(':id')
  async remove(@Param('id') id: string) {
    this.logger.log(`DELETE /assign-agent/${id}`);
    try {
      const deletedAssignment = await this.assignAgentService.remove(id);
      return deletedAssignment;
    } catch (error) {
      this.logger.error(`Failed to delete assignment with id ${id}`, error);
      throw new HttpException(error.message, error.status || HttpStatus.BAD_REQUEST);
    }
  }
}
