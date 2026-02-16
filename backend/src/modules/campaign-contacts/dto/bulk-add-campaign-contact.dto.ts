import { IsArray, ArrayNotEmpty, IsString } from 'class-validator';

export class BulkAddCampaignContactDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  contactIds: string[];
}
