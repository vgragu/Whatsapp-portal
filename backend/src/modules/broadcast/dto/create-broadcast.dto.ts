// import {
//   IsString,
//   IsOptional,
//   IsArray,
//   ValidateNested,
//   IsIn,
//   IsNumber,
//   IsJSON,
// } from 'class-validator';
// import { Type } from 'class-transformer';
// import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// class ContactDto {
//   @ApiProperty()
//   @IsString()
//   id: string;

//   @ApiProperty()
//   @IsString()
//   phone: string;
// }

// export class CreateBroadcastDto {
//   @ApiProperty()
//   @IsString()
//   name: string;

//   @ApiProperty()
//   @IsString()
//   tenantId: string;

//   @ApiProperty()
//   @IsString()
//   sender: string;

//   @ApiProperty({
//     enum: ['free-text', 'image', 'video', 'document', 'audio', 'template']
//   })
//   @IsString()
//   @IsIn(['free-text', 'image', 'video', 'document', 'audio', 'template'])
//   messageType: string;

//   @ApiPropertyOptional()
//   @IsOptional()
//   @IsString()
//   messageText?: string;

//   @ApiPropertyOptional()
//   @IsOptional()
//   @IsString()
//   mediaUrl?: string;

//   @ApiPropertyOptional()
//   @IsOptional()
//   @IsString()
//   caption?: string;

//   @ApiProperty()
//   @IsString()
//   createdBy: string;

//   @ApiProperty({
//     enum: ['manual-selection', 'all', 'group'],
//   })
//   @IsString()
//   @IsIn(['manual-selection', 'all', 'group'])
//   audienceType: string;

//   @ApiPropertyOptional()
//   @IsOptional()
//   @IsString()
//   templateId?: string;

//   @ApiPropertyOptional({
//     type: 'array',
//     example: [{ type: 'body', text: 'Hello {{1}}' }]
//   })
//   @IsOptional()
//   @IsArray()
//   templateComponents?: any[];

//   @ApiProperty({
//     type: [ContactDto],
//   })
//   @IsArray()
//   @ValidateNested({ each: true })
//   @Type(() => ContactDto)
//   contacts: ContactDto[];

//   @ApiPropertyOptional({
//     enum: ['none', 'interval', 'cron'],
//   })
//   @IsOptional()
//   @IsIn(['none', 'interval', 'cron'])
//   scheduleType?: string;

//   @ApiPropertyOptional()
//   @IsOptional()
//   @IsNumber()
//   interval?: number;

//   @ApiPropertyOptional()
//   @IsOptional()
//   @IsString()
//   cron?: string;
// }

import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsIn,
  IsNumber,
  IsNotEmpty,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class ContactDto {
  @ApiProperty({ example: 'contact_1' })
  @IsString()
  @IsNotEmpty()
  id: string;

  @ApiProperty({ example: '919876543210' })
  @IsString()
  @IsNotEmpty()
  phone: string;
}

export class CreateBroadcastDto {
  // -------------------------
  // BASIC INFO
  // -------------------------

  @ApiProperty({
    example: 'New Year Campaign',
    description: 'Broadcast name',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    example: '69300a6695181d87985c15c6',
  })
  @IsString()
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({
    example: 'NibavLifts',
  })
  @IsString()
  @IsNotEmpty()
  sender: string;

  @ApiProperty({
    enum: ['free-text', 'image', 'video', 'document', 'audio', 'template'],
    example: 'free-text',
  })
  @IsString()
  @IsIn(['free-text', 'image', 'video', 'document', 'audio', 'template'])
  messageType: string;

  // -------------------------
  // MESSAGE CONTENT
  // -------------------------

  @ApiPropertyOptional({
    example: 'Hello customer, welcome!',
  })
  @ValidateIf(o => o.messageType === 'free-text')
  @IsString()
  @IsNotEmpty()
  messageText?: string;

  @ApiPropertyOptional({
    example: 'https://example.com/image.jpg',
  })
  @IsOptional()
  @IsString()
  mediaUrl?: string;

  @ApiPropertyOptional({
    example: 'Happy New Year!',
  })
  @IsOptional()
  @IsString()
  caption?: string;

  @ApiProperty({
    example: 'admin',
  })
  @IsString()
  @IsNotEmpty()
  createdBy: string;

  // -------------------------
  // AUDIENCE
  // -------------------------

  @ApiProperty({
    enum: ['manual-selection', 'all', 'group'],
    example: 'manual-selection',
  })
  @IsString()
  @IsIn(['manual-selection', 'all', 'group'])
  audienceType: string;

  @ApiProperty({
    type: [ContactDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContactDto)
  contacts: ContactDto[];

  // -------------------------
  // TEMPLATE
  // -------------------------

  @ApiPropertyOptional({
    example: 'template_123',
  })
  @ValidateIf(o => o.messageType === 'template')
  @IsString()
  @IsNotEmpty()
  templateId?: string;

  @ApiPropertyOptional({
    example: [{ type: 'body', text: 'Hello {{1}}' }],
  })
  @IsOptional()
  @IsArray()
  templateComponents?: any[];

  // -------------------------
  // SCHEDULING
  // -------------------------

  @ApiProperty({
    enum: ['none', 'interval', 'cron'],
    example: 'none',
  })
  @IsString()
  @IsIn(['none', 'interval', 'cron'])
  scheduleType: string;

  @ApiPropertyOptional({
    example: 10,
    description: 'Required when scheduleType = interval',
  })
  @ValidateIf(o => o.scheduleType === 'interval')
  @IsNumber()
  interval?: number;

  @ApiPropertyOptional({
    example: '0 9 * * *',
    description: 'Required when scheduleType = cron',
  })
  @ValidateIf(o => o.scheduleType === 'cron')
  @IsString()
  @IsNotEmpty()
  cron?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  autoRetry?: boolean;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsNumber()
  retryCount?: number;

  @ApiPropertyOptional({ example: 'Asia/Kolkata' })
  @IsOptional()
  @IsString()
  timezone?: string;
}
