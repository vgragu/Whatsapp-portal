import { IsOptional, IsString, IsEnum } from 'class-validator';
import { ConversationStatus } from '@prisma/client';

export class UpdateTwowayDto {
  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsEnum(ConversationStatus)
  status?: ConversationStatus;

  @IsOptional()
  @IsString()
  agentId?: string;
}
