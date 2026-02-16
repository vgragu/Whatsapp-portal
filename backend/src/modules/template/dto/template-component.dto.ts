import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  MaxLength,
  IsEnum,
} from 'class-validator';

/* ----------------------------------
   BUTTON TYPES
---------------------------------- */
export enum TemplateButtonType {
  QUICK_REPLY = 'QUICK_REPLY',
  URL = 'URL',
  PHONE_NUMBER = 'PHONE_NUMBER',
}

/* ----------------------------------
   BUTTON DTO
---------------------------------- */
export class TemplateButtonDto {
  @ApiProperty({
    enum: TemplateButtonType,
    example: TemplateButtonType.QUICK_REPLY,
  })
  @IsEnum(TemplateButtonType)
  type: TemplateButtonType;

  @ApiProperty({
    example: 'Click Here',
  })
  @IsString()
  text: string;

  // URL button only
  @ApiPropertyOptional({
    example: 'https://example.com',
  })
  @IsOptional()
  @IsString()
  url?: string;

  // Phone button only
  @ApiPropertyOptional({
    example: '+919876543210',
  })
  @IsOptional()
  @IsString()
  phone_number?: string;
}

/* ----------------------------------
   COMPONENT EXAMPLE DTO
---------------------------------- */
export class TemplateComponentExampleDto {
  // BODY variables (Meta requires array of arrays)
  @ApiPropertyOptional({
    example: [['Mahesh']],
    description: 'BODY variable examples',
  })
  @IsOptional()
  @IsArray()
  body_text?: string[][];

  // TEXT HEADER example
  @ApiPropertyOptional({
    example: ['Welcome'],
    description: 'Only for HEADER with TEXT format',
  })
  @IsOptional()
  @IsArray()
  header_text?: string[];

  // MEDIA HEADER example (IMAGE / VIDEO / DOCUMENT)
  @ApiPropertyOptional({
    example: ['banner.mp4'],
    description: 'Only for HEADER with IMAGE / VIDEO / DOCUMENT format',
  })
  @IsOptional()
  @IsArray()
  header_handle?: string[];
}

/* ----------------------------------
   MAIN COMPONENT DTO
---------------------------------- */
export class TemplateComponentDto {
  @ApiProperty({
    example: 'BODY',
    description: 'HEADER | BODY | FOOTER | BUTTONS',
  })
  @IsString()
  type: string;

  // HEADER format only
  @ApiPropertyOptional({
    example: 'TEXT',
    description: 'TEXT | IMAGE | VIDEO | DOCUMENT (HEADER only)',
  })
  @IsOptional()
  @IsString()
  format?: string;

  // Used by BODY, HEADER(TEXT), FOOTER
  @ApiPropertyOptional({
    example: 'Hi {{1}}, Welcome!',
    description: 'Component text (BODY / HEADER TEXT / FOOTER)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1024, {
    message: 'text cannot exceed 1024 characters',
  })
  text?: string;

  // Examples (BODY vars / HEADER examples)
  @ApiPropertyOptional({
    type: TemplateComponentExampleDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => TemplateComponentExampleDto)
  example?: TemplateComponentExampleDto;

  // BUTTONS component only
  @ApiPropertyOptional({
    type: [TemplateButtonDto],
    description: 'Buttons (only for BUTTONS component)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateButtonDto)
  buttons?: TemplateButtonDto[];
}