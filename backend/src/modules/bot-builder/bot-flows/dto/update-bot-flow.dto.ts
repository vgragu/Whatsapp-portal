import { PartialType } from '@nestjs/mapped-types';
import { CreateBotFlowDto } from './create-bot-flow.dto';
import { IsOptional, IsObject, IsBoolean, IsString, IsNotEmpty, ValidateIf, Matches, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateBotFlowDto extends PartialType(CreateBotFlowDto) {
  @ApiPropertyOptional({
    example: 'Welcome Flow',
    description: 'Name of the conversation flow',
  })
  @ValidateIf((o) => o.flowName !== undefined)
  @IsString()
  @IsNotEmpty({ message: 'Flow name cannot be empty' })
  @MaxLength(30, { message: 'Flow name cannot exceed 30 characters' })
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Flow name can only contain letters and spaces',
  })
  flowName?: string;

  @ApiPropertyOptional({
    example: { nodes: [], edges: [] },
    description: 'Updated flow JSON',
  })
  @IsObject()
  @IsOptional()
  flowJson?: Record<string, any>;

  @ApiPropertyOptional({
    example: true,
    description: 'Flow status',
  })
  @ValidateIf((o) => o.status !== undefined)
  @IsBoolean({ message: 'Status must be a boolean value (true or false)' })
  status?: boolean;
}
