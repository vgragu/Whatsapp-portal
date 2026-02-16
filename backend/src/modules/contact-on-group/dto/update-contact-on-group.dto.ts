import { PartialType } from '@nestjs/swagger';
import { CreateContactOnGroupDto } from './create-contact-on-group.dto';

export class UpdateContactOnGroupDto extends PartialType(CreateContactOnGroupDto) {}
