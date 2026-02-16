import {
  IsNotEmpty,
  IsString,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCampaignDto {
  @ApiProperty({
    description: 'Campaign name',
    example: 'Black Friday Promo',
  })
  @IsString()
  @IsNotEmpty({ message: 'Campaign name is required.' })
  @MinLength(3, {
    message: 'Campaign name must be at least 3 characters long.',
  })
  @MaxLength(30, {
    message: 'Campaign name must not exceed 30 characters.',
  })
  name: string;

  @ApiProperty({
    description: 'Tenant ID associated with the campaign',
    example: 'tenant_001',
  })
  @IsString()
  @IsNotEmpty({ message: 'tenantId is required.' })
  tenantId: string;
}