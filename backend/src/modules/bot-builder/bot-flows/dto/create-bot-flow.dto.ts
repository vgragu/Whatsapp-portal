import { IsNotEmpty, IsString, IsObject, IsBoolean, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBotFlowDto {
  @ApiProperty({
    example: 'Welcome Flow',
    description: 'Name of the conversation flow',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30, { message: 'Flow name cannot exceed 30 characters' })
  @Matches(/^[a-zA-Z\s]+$/, {
    message: 'Flow name can only contain letters and spaces',
  })
  flowName: string;

  @ApiProperty({
    example: { nodes: [], edges: [] },
    description: 'Flow builder JSON schema',
  })
  @IsObject()
  @IsNotEmpty()
  flowJson: Record<string, any> = {};

  @ApiProperty({
    example: 'bot_12345',
    description: 'Bot ID to which this flow belongs',
  })
  @IsString()
  @IsNotEmpty()
  botId: string;

  @ApiProperty({
    example: true,
    description: 'Flow active or inactive status',
  })
  @IsBoolean()
  status: boolean;
}
