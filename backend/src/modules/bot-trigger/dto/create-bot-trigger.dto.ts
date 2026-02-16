import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsBoolean,
  IsEnum,
} from 'class-validator';

export class CreateBotTriggerDto {
  @IsNotEmpty()
  @IsString()
  businessId: string; // tenant reference

  @IsNotEmpty()
  @IsString()
  botFlowId: string;

  @IsNotEmpty()
  @IsString()
  type: string; // 'trigger' | 'auto_reply'

  @IsNotEmpty()
  @IsString()
  keyword: string; // unique per bot

  @IsOptional()
  @IsString()
  message?: string;

  @IsOptional()
  @IsString()
  responseText: string;
  @IsOptional()
  @IsString()
  nextStepId: string;

  @IsOptional()
  flowJson?: Record<string, any>;

  @IsOptional()
  @IsBoolean()
  status?: boolean;
}
