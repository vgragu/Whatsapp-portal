import { PartialType } from '@nestjs/swagger';
import { CreateBotTriggerDto } from './create-bot-trigger.dto';

export class UpdateBotTriggerDto extends PartialType(CreateBotTriggerDto) {}
