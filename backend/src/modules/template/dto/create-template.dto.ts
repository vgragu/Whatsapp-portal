import { IsEnum, IsString, IsOptional, IsArray, ValidateNested, IsNotEmpty, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Category, Status } from '@prisma/client';
import { TemplateComponentDto } from './template-component.dto';
import { Type } from 'class-transformer';
export class CreateTemplateDto {
  @ApiProperty({
    example: 'welcome_message',
    description:
      'Template name must use only lowercase letters, numbers, and underscores (_) without spaces',
  })
  @IsString()
  @Matches(/^[a-z0-9_]+$/, {
    message:
      'use only lowercase alphanumeric characters and underscores (_) for template names without spaces',
  })
  name: string;

  @ApiProperty({
    example: '68f0c99567d62b6b877cf00c',
    description: 'Business / Tenant ID reference',
  })
  @IsNotEmpty()
  @IsString()
  businessId: string;

  @ApiProperty({
    enum: Category,
    example: Category.MARKETING,
  })
  @IsEnum(Category)
  category: Category;

  @ApiPropertyOptional({
    enum: Status,
    example: Status.PENDING,
  })
  @IsOptional()
  @IsEnum(Status)
  status?: Status;

  @ApiProperty({
    type: [TemplateComponentDto],
    example: [
      {
        type: 'BODY',
        text: 'Hi {{1}}, Nibav Lifts is the best lift in the world',
        example: {
          body_text: [['Mahesh']],
        },
      },
    ],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateComponentDto)
  components: TemplateComponentDto[];

  @ApiPropertyOptional({
    example: 'en_US',
    default: 'en_US',
  })
  @IsOptional()
  @IsString()
  language?: string;
}
