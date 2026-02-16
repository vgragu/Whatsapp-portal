import { Prisma } from '@prisma/client';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateBotSessionDto {
  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsString()
  @IsNotEmpty()
  botId: string;

  @IsString()
  @IsOptional()
  botFlowId?: string;

  @IsString()
  @IsOptional()
  currentNode?: string;

  @IsOptional()
  context?: any;

  @IsOptional()
  expiresAt?: Date;
}
