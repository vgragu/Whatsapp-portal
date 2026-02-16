import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { TenantService } from './tenant.service';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { Query } from '@nestjs/common';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/roles.enum';

@UseGuards(PortalAuthGuard, RolesGuard)
@Controller('tenants')
export class TenantController {
  constructor(private readonly tenantService: TenantService) { }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Post()
  create(@Body() createTenantDto: CreateTenantDto, @Req() req) {
    if (req.user.role !== 'ADMIN') {
      throw new ForbiddenException('Only admins can create tenants');
    }
    return this.tenantService.create(createTenantDto);
  }

  @Get()
  findAll(@Req() req) {
    return this.tenantService.findAll(req.user.id, req.user.role);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.tenantService.findOne(id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateTenantDto: UpdateTenantDto) {
    return this.tenantService.update(id, updateTenantDto);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.tenantService.remove(id);
  }
  @Get('byMeta')
  async getTenantByMeta(
    @Query('businessId') businessId: string,
    @Query('phoneNumberId') phoneNumberId: string,
  ) {
    return this.tenantService.findByMeta(businessId, phoneNumberId);
  }
}
