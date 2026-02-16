import { IsEnum, IsOptional, IsString } from 'class-validator';
import { MessageDirection } from '@prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateMessageDto {
  @ApiPropertyOptional({
    description: 'Updated message content',
    example: 'Hello! How can I help you?',
  })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({
    description: 'Message direction',
    enum: MessageDirection,
    example: MessageDirection.OUTBOUND,
  })
  @IsOptional()
  @IsEnum(MessageDirection)
  direction?: MessageDirection;

  @ApiPropertyOptional({
    description: 'Sender ID (agent or customer)',
    example: 'agent_123',
  })
  @IsOptional()
  @IsString()
  senderId?: string;

  @ApiPropertyOptional({
    description: 'Media URL',
    example: 'uploads/chat-media/photo123.jpg',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  mediaUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Media type (image, video, audio, document)',
    example: 'image',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  mediaType?: string | null;
}
