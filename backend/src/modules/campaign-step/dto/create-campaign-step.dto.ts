import {
  IsString,
  IsOptional,
  IsInt,
  IsArray,
  IsObject,
  IsNotEmpty,
  ValidateIf,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCampaignStepDto {
  // ---------------------------------------------------------
  // CAMPAIGN
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Campaign ID',
    example: '6967639df4dba8877d891b1a',
  })
  @IsString()
  @IsNotEmpty({ message: 'campaignId is required' })
  campaignId: string;

  // ---------------------------------------------------------
  // ORDER / DELAY
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Step execution order (1, 2, 3...)',
    example: 1,
  })
  @IsInt()
  order: number;

  @ApiProperty({
    description: 'Delay in minutes before sending this step',
    example: 30,
    required: false,
  })
  @IsOptional()
  @IsInt()
  delay?: number;

  // ---------------------------------------------------------
  // FRONTEND-ONLY (IGNORED BY BACKEND)
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Frontend-only field (ignored by backend)',
    example: 'message',
    required: false,
  })
  @IsOptional()
  @IsString()
  messageType?: string;

  // ---------------------------------------------------------
  // STEP TYPE
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Type of step',
    enum: ['message', 'template'],
    example: 'message',
  })
  @IsString()
  type: 'message' | 'template';

  // ---------------------------------------------------------
  // MESSAGE MODE
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Message content (required when type = "message")',
    example: 'Hello {{name}}, welcome!',
    required: false,
  })
  @ValidateIf(o => o.type === 'message')
  @IsString()
  @IsNotEmpty({ message: 'content is required when type is message' })
  content?: string;

  // ---------------------------------------------------------
  // TEMPLATE MODE
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Template ID (required when type = "template")',
    example: 'tmpl_xyz123',
    required: false,
  })
  @ValidateIf(o => o.type === 'template')
  @IsString()
  @IsNotEmpty({ message: 'templateId is required when type is template' })
  templateId?: string;

  @ApiProperty({
    description: 'Raw template params (ignored by backend)',
    required: false,
    example: { header: 'John', body: ['Offer', 'Today'] },
  })
  @IsOptional()
  @IsObject()
  templateParams?: any;

  @ApiProperty({
    description: 'Parsed template variables (backend only)',
    required: false,
    example: { header: ['name'], body: ['offer', 'date'] },
  })
  @IsOptional()
  @IsObject()
  templateData?: any;

  // ---------------------------------------------------------
  // SCHEDULING
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Send after (immediately / minutes / schedule)',
    example: 'immediately',
    required: false,
  })
  @IsOptional()
  @IsString()
  sendAfter?: string;
  // ---------------------------------------------------------
  // SINGLE CONTACT (OPTIONAL)
  // ---------------------------------------------------------
  @ApiProperty({
    description: 'Target a single contact (optional)',
    example: '693fe006b983ec4bb2f53926',
    required: false,
  })
  @IsOptional()
  @IsString()
  contactId?: string;
}
