import { Injectable, NotFoundException } from '@nestjs/common';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { Role } from '@prisma/client';

@Injectable()
export class UserService {
  constructor(private prisma: PrismaService) { }

  async create(createUserDto: CreateUserDto) {
    try {
      const hashedPassword: string = await bcrypt.hash(
        createUserDto.password,
        10,
      );

      return await this.prisma.user.create({
        data: {
          tenantIds: createUserDto.tenantIds || [],
          email: createUserDto.email,
          passwordHash: hashedPassword,
          fullName: createUserDto.fullName,
          company: createUserDto.company,
          country: createUserDto.country,
          states: createUserDto.states,
          role: createUserDto.role ?? Role.ADMIN,
          isActive: createUserDto.isActive ?? true,
        },
      });
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error('User creation failed:', error.message);
        throw new Error(`User creation failed: ${error.message}`);
      }
      console.error('Unexpected error:', error);
      throw new Error('Unexpected error during user creation');
    }
  }

  async findAllUsers() {
    return await this.prisma.user.findMany({
      include: { tenants: true },
    });
  }

  async findAll() {
    return this.prisma.user.findMany({
      include: { tenants: true },
    });
  }

  async findOne(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: { tenants: true },
    });
    if (!user) throw new NotFoundException(`User with ID ${id} not found`);
    return user;
  }

  async update(id: string, updateUserDto: UpdateUserDto) {
    const data: any = { ...updateUserDto };

    if (data.password) {
      data['passwordHash'] = await bcrypt.hash(data.password, 10);
      delete data.password;
    }

    // Handle tenantIds specifically if provided
    if (data.tenantIds) {
      // For many-to-many, we can just set the array of IDs
      data.tenantIds = data.tenantIds;
    }

    return this.prisma.user.update({
      where: { id },
      data,
    });
  }

  async remove(id: string) {
    return this.prisma.user.delete({ where: { id } });
  }
}
