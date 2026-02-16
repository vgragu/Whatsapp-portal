import { IsEmail, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateContactDto {
  @ApiProperty({
    example: 'John',
    description: 'First name of the contact',
  })
  @IsString()
  @IsNotEmpty()
  firstName: string;

  @ApiPropertyOptional({
    example: 'Doe',
    description: 'Last name of the contact',
  })
  @IsString()
  @IsOptional()
  lastName?: string;

  @ApiProperty({
    example: '+919876543210',
    description: 'Phone number of the contact (E.164 format recommended)',
  })
  @IsString()
  phone: string;

  @ApiPropertyOptional({
    example: 'john@example.com',
    description: 'Email address of the contact',
  })
  @IsEmail()
  @IsOptional()
  email?: string;

  @ApiPropertyOptional({
    example: 'Mumbai',
    description: 'City of the contact',
  })
  @IsString()
  @IsOptional()
  city?: string;

  @ApiPropertyOptional({
    example: 'India',
    description: 'Country of the contact',
  })
  @IsString()
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({
    example: '65fead90123abc45de678901',
    description: 'Business ID this contact belongs to',
  })
  @IsString()
  @IsOptional()
  businessId?: string;
}
