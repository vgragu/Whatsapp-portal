import { Module } from '@nestjs/common';
import { ContactOnGroupService } from './contact-on-group.service';
import { ContactOnGroupController } from './contact-on-group.controller';

@Module({
  controllers: [ContactOnGroupController],
  providers: [ContactOnGroupService],
})
export class ContactOnGroupModule {}
