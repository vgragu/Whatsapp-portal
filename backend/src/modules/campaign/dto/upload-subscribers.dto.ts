import { IsString } from 'class-validator';

export class UploadSubscribersDto {
  @IsString()
  campaignId: string;
}
