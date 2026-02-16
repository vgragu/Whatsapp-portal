import { IsString, IsNotEmpty, IsOptional, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBotDto {
  @ApiProperty({ example: 'My First Bot' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(30, { message: 'Bot name cannot exceed 30 characters' })
  name: string;

  @ApiProperty({ example: 'tenant_123' })
  @IsNotEmpty()
  tenantId: string;

  @ApiProperty({ example: true, required: false })
  @IsBoolean()
  @IsOptional()
  status: boolean;
}
