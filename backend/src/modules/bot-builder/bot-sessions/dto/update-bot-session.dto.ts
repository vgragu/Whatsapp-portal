import { PartialType } from '@nestjs/mapped-types';
import { CreateBotSessionDto } from './create-bot-session.dto';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Prisma } from '@prisma/client';

export class UpdateBotSessionDto extends PartialType(CreateBotSessionDto) {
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
}
