import { IsString, IsEnum, IsOptional, IsNumber } from 'class-validator';
import { MessageDirection } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class CreateMessageDto {
  @ApiPropertyOptional({
    description: 'Text content of the message',
    example: 'Hello! How can I help you?',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  content?: string;

  @ApiProperty({
    description: 'Message direction',
    enum: MessageDirection,
  })
  @IsEnum(MessageDirection)
  direction: MessageDirection;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  senderId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mediaId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mediaUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  mediaType?: string;
  // ✅ ADD THIS FIELD
  @ApiPropertyOptional({
    description: 'Original file name',
    example: 'invoice.pdf',
  })
  @IsOptional()
  @IsString()
  filename?: string;

  // ✅ REQUIRED FOR DEDUP
  @ApiPropertyOptional({
    description: 'WhatsApp webhook message ID (msg.id)',
  })
  @IsOptional()
  @IsString()
  whatsappMessageId?: string;
  
  @ApiPropertyOptional()
@IsOptional()
@IsNumber()
latitude?: number;

@ApiPropertyOptional()
@IsOptional()
@IsNumber()
longitude?: number;

@ApiPropertyOptional()
@IsOptional()
@IsString()
locationName?: string;

@ApiPropertyOptional()
@IsOptional()
@IsString()
locationAddress?: string;

}

