// src/assign-agent/dto/create-assign-agent.dto.ts
import { IsString } from 'class-validator';

export class CreateAssignAgentDto {
  @IsString()
  conversationId: string;

  @IsString()
  agentId: string;
}