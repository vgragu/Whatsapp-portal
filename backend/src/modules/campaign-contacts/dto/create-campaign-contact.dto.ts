import { IsString, IsOptional, IsDateString } from 'class-validator';

export class CreateCampaignContactDto {
  @IsString()
  campaignId: string;

  @IsString()
  contactId: string;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsDateString()
  lastSentAt?: string;
}
