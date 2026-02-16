import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
} from '@nestjs/swagger';

import { ContactOnGroupService } from './contact-on-group.service';
import { CreateContactOnGroupDto } from './dto/create-contact-on-group.dto';
import { UpdateContactOnGroupDto } from './dto/update-contact-on-group.dto';

@ApiTags('contact-on-group')
@Controller('contact-on-group')
export class ContactOnGroupController {
  constructor(private readonly contactOnGroupService: ContactOnGroupService) {}

  // ------------------ CREATE ------------------
  @Post()
  @ApiOperation({ summary: 'Create a new contact on group' })
  @ApiBody({ type: CreateContactOnGroupDto })
  @ApiResponse({ status: 201, description: 'Contact created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input payload' })
  create(@Body() createContactOnGroupDto: CreateContactOnGroupDto) {
    return this.contactOnGroupService.create(createContactOnGroupDto);
  }

  // ------------------ FIND ALL ------------------
  @Get()
  @ApiOperation({ summary: 'Get all contacts on groups' })
  @ApiResponse({ status: 200, description: 'List of contacts fetched' })
  findAll() {
    return this.contactOnGroupService.findAll();
  }

  // ------------------ FIND ONE ------------------
  @Get(':id')
  @ApiOperation({ summary: 'Get contact on group by ID' })
  @ApiParam({ name: 'id', example: 1, description: 'The contact ID' })
  @ApiResponse({ status: 200, description: 'Contact details fetched' })
  @ApiResponse({ status: 404, description: 'Contact not found' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.contactOnGroupService.findOne(id);
  }

  // ------------------ UPDATE ------------------
  @Patch(':id')
  @ApiOperation({ summary: 'Update a contact on group' })
  @ApiParam({ name: 'id', example: 1, description: 'The contact ID' })
  @ApiBody({ type: UpdateContactOnGroupDto })
  @ApiResponse({ status: 200, description: 'Contact updated successfully' })
  @ApiResponse({ status: 404, description: 'Contact not found' })
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateContactOnGroupDto: UpdateContactOnGroupDto,
  ) {
    return this.contactOnGroupService.update(id, updateContactOnGroupDto);
  }

  // ------------------ DELETE ------------------
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a contact from group' })
  @ApiParam({ name: 'id', example: 1, description: 'The contact ID' })
  @ApiResponse({ status: 200, description: 'Contact deleted successfully' })
  @ApiResponse({ status: 404, description: 'Contact not found' })
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.contactOnGroupService.remove(id);
  }
}
