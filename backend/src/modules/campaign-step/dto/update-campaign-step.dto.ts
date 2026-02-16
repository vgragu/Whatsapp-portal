// src/modules/campaign-step/dto/update-campaign-step.dto.ts

import {
  IsString,
  IsOptional,
  IsInt,
  IsArray,
  IsObject,
  ValidateIf,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateCampaignStepDto {
  // -------------------------------
  // ORDER / SCHEDULING
  // -------------------------------
  @ApiProperty({
    description: 'Updated step order (position in sequence)',
    example: 2,
    required: false,
  })
  @IsOptional()
  @IsInt()
  order?: number;

  @ApiProperty({
    description: 'Updated delay time in minutes',
    example: 15,
    required: false,
  })
  @IsOptional()
  @IsInt()
  delay?: number;

  @ApiProperty({
    description: 'Send-after mode override',
    example: 'immediately',
    required: false,
  })
  @IsOptional()
  @IsString()
  sendAfter?: string;

  // -------------------------------
  // STEP TYPE
  // -------------------------------
  @ApiProperty({
    description: 'Step type override',
    example: 'template',
    required: false,
    enum: ['message', 'template', 'path'],
  })
  @IsOptional()
  @IsString()
  type?: 'message' | 'template' | 'path';

  // -------------------------------
  // TEXT MODE
  // -------------------------------
  @ApiProperty({
    description: 'Updated text content (for type = message)',
    example: 'Updated promotional message',
    required: false,
  })
  @ValidateIf(o => o.type === 'message')
  @IsOptional()
  @IsString()
  content?: string;

  // -------------------------------
  // TEMPLATE MODE
  // -------------------------------
  @ApiProperty({
    description: 'Updated template ID (for type = template)',
    example: 'tmpl_new123',
    required: false,
  })
  @ValidateIf(o => o.type === 'template')
  @IsOptional()
  @IsString()
  templateId?: string;

  @ApiProperty({
    description: 'Frontend template parameters (ignored by backend)',
    required: false,
    example: { header: 'John', body: ['New Offer'] },
  })
  @IsOptional()
  @IsObject()
  templateParams?: any;

  @ApiProperty({
    description: 'Backend-generated template variables',
    required: false,
    example: { headerVars: ['name'], bodyVars: ['product'] },
  })
  @IsOptional()
  @IsObject()
  templateData?: any;

  // -------------------------------
  // SINGLE CONTACT OVERRIDE
  // -------------------------------
  @ApiProperty({
    description: 'Target a specific contact only (optional)',
    example: 'contact_123',
    required: false,
  })
  @IsOptional()
  @IsString()
  contactId?: string;
}
