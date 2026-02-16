import { PartialType } from '@nestjs/mapped-types';
import { CreateBotDto } from './create-bot.dto';
import { IsBoolean, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateBotDto extends PartialType(CreateBotDto) {
  @ApiPropertyOptional({ example: 'My Updated Bot' })
  @ValidateIf((o) => o.name !== undefined)
  @IsString()
  @MaxLength(30, { message: 'Bot name cannot exceed 30 characters' })
  name?: string;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  status: boolean;
}
