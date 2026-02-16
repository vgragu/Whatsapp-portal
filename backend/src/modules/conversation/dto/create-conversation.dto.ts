import {
  IsString,
  IsOptional,
  IsEnum,
  IsNotEmpty,
  Matches,
  ValidateIf,
} from 'class-validator';
import { ConversationStatus } from '@prisma/client';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateConversationDto {
  @ApiProperty({
    description: 'Tenant ID (Mongo ObjectId)',
    example: '69300a6695181d87985c15c6',
  })
  @IsNotEmpty({ message: 'businessId is required' })
  @ValidateIf((o) => o.businessId && o.businessId.trim() !== '')
  @Matches(/^[0-9a-fA-F]{24}$/, {
    message: 'businessId must be a valid',
  })
  businessId: string;

  @ApiProperty({
    description: 'Phone number (10 digits)',
    example: '8248346150',
  })
  @IsNotEmpty({ message: 'Phone number must be required' })
  @ValidateIf((o) => o.phoneNumber && o.phoneNumber.trim() !== '')
  @Matches(/^[0-9]{10}$/, {
    message: 'Phone number must be exactly 10 digits',
  })
  phoneNumber: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  customerName?: string;

  @ApiProperty({
    enum: ConversationStatus,
    example: ConversationStatus.OPEN,
  })
  @IsEnum(ConversationStatus)
  status: ConversationStatus;
}

