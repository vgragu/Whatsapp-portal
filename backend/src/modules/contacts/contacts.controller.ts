import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  BadRequestException,
  Req,
  UseGuards,
} from '@nestjs/common';
import express from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiCreatedResponse,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiParam,
  ApiBody,
  ApiQuery,
} from '@nestjs/swagger';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { ApiExcludeEndpoint } from '@nestjs/swagger';

@ApiTags('contacts')
@Controller('contacts')
@UseGuards(PortalAuthGuard)
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  // ------------------ CREATE ------------------
  @ApiExcludeEndpoint()
  @Post()
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Create a new contact' })
  @ApiBody({ type: CreateContactDto })
  @ApiCreatedResponse({ description: 'Contact created successfully' })
  @ApiBadRequestResponse({ description: 'Invalid input payload' })
  create(@Body() createContactDto: CreateContactDto) {
    return this.contactsService.create(createContactDto);
  }

  // ------------------ FIND ALL ------------------
  @Get()
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get all contacts for a tenant' })
  @ApiQuery({
    name: 'tenant',
    required: true,
    description: 'Tenant identifier (required)',
    example: '68f0c99567d62b6b877cf00c',
  })
  @ApiResponse({ status: 200, description: 'List of contacts fetched' })
  @ApiBadRequestResponse({ description: 'tenant query is required' })
  async findAll(@Query('tenant') tenant: string, @Req() req: express.Request) {
    console.log(tenant);
    if (!tenant) {
      throw new BadRequestException('tenant query is required');
    }
    return this.contactsService.findAll(tenant);
  }

  // ------------------ FIND ONE ------------------
  @Get(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Get contact by ID' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Contact ID',
    example: '696f712291f1b492c55dc819',
  })
  @ApiResponse({ status: 200, description: 'Contact details fetched' })
  @ApiNotFoundResponse({ description: 'Contact not found' })
  findOne(@Param('id') id: string) {
    return this.contactsService.findOne(id);
  }

  // ------------------ UPDATE ------------------
  @ApiExcludeEndpoint()
  @Patch(':id')
  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @ApiOperation({ summary: 'Update contact by ID' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Contact ID',
    example: '64b8f2...',
  })
  @ApiBody({ type: UpdateContactDto })
  @ApiResponse({ status: 200, description: 'Contact updated successfully' })
  @ApiNotFoundResponse({ description: 'Contact not found' })
  update(@Param('id') id: string, @Body() updateContactDto: UpdateContactDto) {
    return this.contactsService.update(id, updateContactDto);
  }

  // ------------------ DELETE ------------------
  @ApiExcludeEndpoint()
  @Delete(':id')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Delete contact by ID' })
  @ApiParam({
    name: 'id',
    required: true,
    description: 'Contact ID',
    example: '64b8f2...',
  })
  @ApiResponse({ status: 200, description: 'Contact deleted successfully' })
  @ApiNotFoundResponse({ description: 'Contact not found' })
  remove(@Param('id') id: string) {
    return this.contactsService.remove(id);
  }
}
