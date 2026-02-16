// src/modules/template/template.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpException,
  HttpStatus,
  UseGuards,
  ParseEnumPipe,
} from '@nestjs/common';
import {
  ApiBody,
  ApiOperation,
  ApiTags,
  ApiCreatedResponse,
  ApiBadRequestResponse,
  ApiUnauthorizedResponse,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { TemplateService } from './template.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { Roles } from 'src/modules/auth/roles.decorator';
import { Role } from 'src/modules/auth/roles.enum';
import { Status } from '@prisma/client';

@ApiTags('Template')
@Controller('template-db')
@UseGuards(PortalAuthGuard)
@ApiUnauthorizedResponse({
  description: 'Unauthorized – Invalid or missing token',
})
export class TemplateController {
  constructor(private readonly templateService: TemplateService) {}

 @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Post()
  @ApiOperation({
    summary: 'Create a WhatsApp Template',
    description:
      'Creates a WhatsApp template in the database and sends it to Meta for approval.',
  })
  @ApiBody({ type: CreateTemplateDto })
  @ApiCreatedResponse({
    description: 'Template successfully created and sent to Meta',
    schema: {
      example: {
        id: 'tpl_12345',
        status: 'PENDING',
        message: 'Template created successfully',
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Invalid payload or template creation failed',
    schema: {
      example: {
        status: 'error',
        message: 'Failed to create WhatsApp Template',
        details: 'Validation error or Meta API failure',
      },
    },
  })
  @ApiInternalServerErrorResponse({
    description: 'Unexpected server error',
  })
  async create(@Body() dto: CreateTemplateDto) {
    try {
      const userId = '68e50ca1e39af1d1765e377e';

      return await this.templateService.createFullTemplate({
        payload: { ...dto, createdBy: userId },
      });
    } catch (error: any) {
      throw new HttpException(
        {
          status: 'error',
          message: 'Failed to create WhatsApp Template',
          details: error.message,
        },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  //@Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get('business/:businessId')
  @ApiOperation({
    summary: 'Get templates by business ID',
  })
  @ApiParam({
    name: 'businessId',
    description: 'Business identifier',
  })
  @ApiOkResponse({
    description: 'List of templates',
  })
  async findAll(@Param('businessId') businessId: string) {
    return this.templateService.findAll(businessId);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get('check-name')
  @ApiOperation({
    summary: 'Check if template name exists',
  })
  @ApiQuery({ name: 'name', description: 'Template name' })
  @ApiQuery({ name: 'language', description: 'Language code (en_US)' })
  @ApiOkResponse({
    schema: {
      example: {
        exists: true,
      },
    },
  })
  async checkName(
    @Query('name') name: string,
    @Query('language') language: string,
    @Query('businessId') businessId: string,
  ) {
    const exists = await this.templateService.isNameExists(name, language, businessId);
    return { exists };
  }

    @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  @Get(':id')
  @ApiOperation({
    summary: 'Get template by ID',
  })
  @ApiParam({
    name: 'id',
    description: 'Template ID',
  })
  async findOne(@Param('id') id: string) {
    return this.templateService.findOne(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
@Get('status/:status')
@ApiOperation({
  summary: 'Get templates by status',
})
@ApiParam({
  name: 'status',
  enum: Status,
  description: 'Template status (PENDING, APPROVED, REJECTED)',
})
async findByStatus(
  @Param(
    'status',
    new ParseEnumPipe(Status, {
      errorHttpStatusCode: 400,
    }),
  )
  status: Status,
) {
  return this.templateService.findByStatus(status);
}


  // @Roles(Role.ADMIN, Role.MANAGER, Role.AGENT)
  // @Patch(':id')
  // @ApiOperation({
  //   summary: 'Update a template',
  // })
  // @ApiBody({ type: UpdateTemplateDto })
  // async update(
  //   @Param('id') id: string,
  //   @Body() updateTemplateDto: UpdateTemplateDto,
  // ) {
  //   return this.templateService.update(id, updateTemplateDto);
  // }

@Roles(Role.ADMIN)
@Patch(':id/delete')
@ApiOperation({ summary: 'Soft delete template' })
async softDeleteTemplate(@Param('id') id: string) {
  return this.templateService.softDelete(id);
}

  @Patch(':id/check-approval')
  async checkApproval(@Param('id') id: string) {
    const result =
      await this.templateService.checkAndFinalizeTemplate(id);

    return result;
  }

}
