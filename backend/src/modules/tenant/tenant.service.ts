import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { encrypt, decrypt } from 'src/utils/crypto';

@Injectable()
export class TenantService {
  constructor(private prisma: PrismaService) { }

  async create(createTenantDto: CreateTenantDto) {
    const {
      name,
      businessId,
      phoneNumberId,
      displayNumber,
      accessToken,
      webhookVerifyKey,
      company,
      country,
      appSecret,
    } = createTenantDto;

    try {
      const existingTenant = await this.prisma.tenant.findFirst({
        where: {
          OR: [{ businessId }, { phoneNumberId }, { name }],
        },
      });

      if (existingTenant) {
        throw new Error(
          `Tenant with the same name, business ID, or phone number already exists`,
        );
      }

      return await this.prisma.tenant.create({
        data: {
          name,
          businessId,
          phoneNumberId,
          displayNumber,
          accessToken: encrypt(accessToken),
          webhookVerifyKey: encrypt(webhookVerifyKey),
          appSecret: appSecret ? encrypt(appSecret) : null,
          users: createTenantDto.users
            ? {
              connect: createTenantDto.users.map((userId) => ({
                id: userId,
              })),
            }
            : undefined,
          company,
          country,
        },
      });
    } catch (err) {
      console.error('Error creating tenant:', err);
      throw new Error(err.message || 'Failed to create tenant');
    }
  }

  async findAll(userId?: string, role?: string) {
    if (role === 'ADMIN') {
      return this.prisma.tenant.findMany({
        include: { users: true },
      });
    }
    const tenants = await this.prisma.tenant.findMany({
      where: {
        users: {
          some: {
            id: userId,
          },
        },
      },
      include: { users: true },
    });
    return tenants.map((t) => this.decryptTenantFields(t));
  }

  async findOne(id: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id },
      include: { users: true },
    });
    if (!tenant) throw new NotFoundException(`Tenant with ID ${id} not found`);

    try {
      if (tenant.accessToken) {
        tenant.accessToken = decrypt(tenant.accessToken);
      }
      if (tenant.webhookVerifyKey) {
        tenant.webhookVerifyKey = decrypt(tenant.webhookVerifyKey);
      }
    } catch (e) {
      console.error(`Failed to decrypt tokens for tenant ${id}`, e);
      // Optionally fallback or re-throw. For editing, sending back encrypted might be confusing if displayed.
      // But if decryption fails, likely data corruption or wrong key.
    }


    return this.decryptTenantFields(tenant);
  }

  async update(id: string, updateTenantDto: UpdateTenantDto) {
    // ... existing update logic ...
    const {
      users,
      name,
      businessId,
      phoneNumberId,
      displayNumber,
      accessToken,
      webhookVerifyKey,
      company,
      country,
      appSecret,
    } = updateTenantDto;

    const data: any = {
      ...(name !== undefined && { name }),
      ...(businessId !== undefined && { businessId }),
      ...(phoneNumberId !== undefined && { phoneNumberId }),
      ...(displayNumber !== undefined && { displayNumber }),
      ...(company !== undefined && { company }),
      ...(country !== undefined && { country }),

      ...(accessToken !== undefined && {
        accessToken: encrypt(accessToken),
      }),

      ...(webhookVerifyKey !== undefined && {
        webhookVerifyKey: encrypt(webhookVerifyKey),
      }),
      ...(appSecret !== undefined && {
        appSecret: appSecret ? encrypt(appSecret) : null,
      }),

      ...(users
        ? {
          users: {
            set: [],
            connect: users.map((userId) => ({ id: userId })),
          },
        }
        : {}),
    };

    const updated = await this.prisma.tenant.update({
      where: { id },
      data,
      include: { users: true },
    });

    return this.decryptTenantFields(updated);
  }

  async remove(id: string) {
    return this.prisma.tenant.delete({ where: { id } });
  }

  async findByPhoneNumberId(phoneNumberId: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: { phoneNumberId },
      include: { users: true },
    });
    if (!tenant)
      throw new NotFoundException(
        `Tenant with phoneNumberId ${phoneNumberId} not found`,
      );
    return this.decryptTenantFields(tenant);
  }

  async findByMeta(businessId: string, phoneNumberId: string) {
    const tenant = await this.prisma.tenant.findFirst({
      where: {
        OR: [{ businessId }, { phoneNumberId }],
      },
      include: { users: true },
    });

    if (!tenant) {
      throw new NotFoundException(
        `No tenant found for businessId=${businessId} or phoneNumberId=${phoneNumberId}`,
      );
    }

    return this.decryptTenantFields(tenant);
  }

  private decryptTenantFields(tenant: any) {
    if (!tenant) return tenant;

    if (tenant.accessToken) {
      try {
        tenant.accessToken = decrypt(tenant.accessToken);
      } catch (e) {
        console.error('Failed to decrypt accessToken', e);
      }
    }
    if (tenant.webhookVerifyKey) {
      try {
        tenant.webhookVerifyKey = decrypt(tenant.webhookVerifyKey);
      } catch (e) {
        console.error('Failed to decrypt webhookVerifyKey', e);
      }
    }
    if (tenant.appSecret) {
      try {
        tenant.appSecret = decrypt(tenant.appSecret);
      } catch (e) {
        console.error('Failed to decrypt appSecret', e);
      }
    }

    return tenant;
  }
}
