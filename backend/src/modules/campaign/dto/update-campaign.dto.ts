import { IsOptional, IsString, IsDateString, IsIn, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UpdateCampaignDto {
  @ApiProperty({
    description: 'Updated campaign name',
    example: 'New Year Promo',
    required: false,
  })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({
    description: 'Updated campaign description',
    example: 'Revised discount details',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Campaign status',
    example: 'active',
    required: false,
    enum: ['draft', 'active', 'completed'],
  })
  @IsOptional()
  @IsString()
  @IsIn(['draft', 'active', 'completed'])
  status?: string;

  @ApiProperty({
    description: 'New schedule date/time (ISO)',
    example: '2025-02-01T12:00:00Z',
    required: false,
  })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @ApiProperty({
    description: 'Business ID associated with the campaign',
    example: 'business_123',
    required: false,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  businessId?: string;

  @ApiProperty({
    description: 'Tenant ID (mandatory for updating)',
    example: 'tenant_001',
  })
  @IsString()
  @IsNotEmpty()
  tenantId: string;
}
