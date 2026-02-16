import { IsBoolean } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeleteTemplateDto {
  @ApiProperty({
    example: true,
    description: 'Soft delete flag',
  })
  @IsBoolean()
  isDeleted: true;
}
