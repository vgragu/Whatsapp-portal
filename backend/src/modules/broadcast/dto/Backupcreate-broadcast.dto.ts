import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsIn,
  IsNumber,
  IsJSON,
} from 'class-validator';
import { Type } from 'class-transformer';

class ContactDto {
  @IsString()
  id: string;

  @IsString()
  phone: string;
}

export class CreateBroadcastDto {
  @IsString()
  name: string;

  @IsString()
  tenantId: string;
  
  @IsString()
  sender: string;

  @IsString()
  @IsIn(['free-text', 'image', 'video', 'document', 'audio', 'template'])
  messageType: 'free-text' | 'image' | 'video' | 'document' | 'audio' | 'template';


  @IsOptional()
  @IsString()
  messageText?: string;

  @IsOptional()
  @IsString()
  mediaUrl?: string;

  @IsOptional()
  @IsString()
  caption?: string;

  @IsString()
  createdBy: string;

  @IsString()
  @IsIn(['manual-selection', 'all', 'group'])
  audienceType: 'manual-selection' | 'all' | 'group';

  @IsOptional()
  @IsString()
  templateId?: string;

  @IsOptional()
  @IsArray()
  templateComponents?: any[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContactDto)
  contacts: ContactDto[];

  // Scheduling fields
  @IsOptional()
  @IsIn(['none', 'interval', 'cron'])
  scheduleType?: 'none' | 'interval' | 'cron';

  @IsOptional()
  @IsNumber()
  interval?: number; // milliseconds

  @IsOptional()
  @IsString()
  cron?: string; // cron expression
}
