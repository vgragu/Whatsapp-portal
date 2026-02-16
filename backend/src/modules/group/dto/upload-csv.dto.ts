// src/group/dto/upload-csv.dto.ts
import { IsMongoId, IsNotEmpty } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class UploadCsvDto {
  @ApiProperty({
    example: '64f8c1234ab9cd5678ef9012',
    description: 'The MongoDB Group ID where contacts will be added',
  })
  @IsMongoId()
  @IsNotEmpty()
  groupId: string;
}
