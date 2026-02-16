// src/group/dto/create-group.dto.ts
import { IsString, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateGroupDto {
  @ApiProperty({
    example: 'Leads',
    description: 'Name of the group',
  })
  @IsString()
  @IsNotEmpty()
  name: string;
}
