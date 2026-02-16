import { Injectable } from '@nestjs/common';
import { CreateContactOnGroupDto } from './dto/create-contact-on-group.dto';
import { UpdateContactOnGroupDto } from './dto/update-contact-on-group.dto';

@Injectable()
export class ContactOnGroupService {
  create(createContactOnGroupDto: CreateContactOnGroupDto) {
    return 'This action adds a new contactOnGroup';
  }

  findAll() {
    return `This action returns all contactOnGroup`;
  }

  findOne(id: number) {
    return `This action returns a #${id} contactOnGroup`;
  }

  update(id: number, updateContactOnGroupDto: UpdateContactOnGroupDto) {
    return `This action updates a #${id} contactOnGroup`;
  }

  remove(id: number) {
    return `This action removes a #${id} contactOnGroup`;
  }
}
