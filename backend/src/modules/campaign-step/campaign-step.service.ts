// src/modules/campaign/campaign-step.service.ts

import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCampaignStepDto } from './dto/create-campaign-step.dto';
import { UpdateCampaignStepDto } from './dto/update-campaign-step.dto';

@Injectable()
export class CampaignStepService {
  constructor(private readonly prisma: PrismaService) { }

  // ============================================================
  // CREATE STEP
  // ============================================================
  async create(dto: CreateCampaignStepDto) {
    return this.prisma.campaignStep.create({
      data: {
        campaignId: dto.campaignId,
        order: dto.order ?? 1,
        delay: dto.delay ?? 0,
        sendAfter: dto.sendAfter ?? 'immediately',
        type: dto.type,
        content: dto.type === 'message' ? dto.content ?? '' : '',
        templateId: dto.type === 'template' ? dto.templateId : null,
        templateData: dto.templateData || null,
        contactId: dto.contactId ?? null,
      },
    });
  }


  // ============================================================
  // GET ALL STEPS
  // ============================================================
  findAll() {
    return this.prisma.campaignStep.findMany({
      where: {
        isDeleted: false,
        campaign: { isDeleted: false },
      },
      include: { campaign: true, contact: true },
      orderBy: { createdAt: 'desc' },
    });
  }


  // ============================================================
  // GET STEP BY ID
  // ============================================================
  findOne(id: string) {
    return this.prisma.campaignStep.findUnique({
      where: { id },
      include: { campaign: true, contact: true },
    });
  }

  // ============================================================
  // GET STEPS BY CAMPAIGN
  // ============================================================
  findByCampaign(campaignId: string) {
    return this.prisma.campaignStep.findMany({
      where: {
        campaignId,
        isDeleted: false,
        campaign: { isDeleted: false },
      },
      include: { campaign: true, contact: true },
      orderBy: { createdAt: 'desc' },
    });
  }


  // ============================================================
  // UPDATE STEP
  // ============================================================
  async update(id: string, dto: UpdateCampaignStepDto) {
    return this.prisma.campaignStep.update({
      where: { id },
      data: {
        order: dto.order,
        delay: dto.delay,
        sendAfter: dto.sendAfter,
        type: dto.type,
        content: dto.type === 'message' ? dto.content : undefined,
        templateId: dto.type === 'template' ? dto.templateId : undefined,
        templateData: dto.templateData,
      },
    });
  }

  // ============================================================
  // DELETE STEP
  // ============================================================
  async remove(id: string) {
    const step = await this.prisma.campaignStep.findFirst({
      where: { id, isDeleted: false },
    });

    if (!step) {
      throw new BadRequestException('Campaign step not found');
    }

    await this.prisma.campaignStep.update({
      where: { id },
      data: { isDeleted: true },
    });

    return { message: 'Campaign step deleted successfully' };
  }

  async removeByCampaign(campaignId: string) {
    await this.prisma.campaignStep.updateMany({
      where: { campaignId, isDeleted: false },
      data: { isDeleted: true },
    });

    return { message: 'All campaign steps deleted successfully' };
  }

  /* remove(id: string) {
     return this.prisma.campaignStep.delete({
       where: { id },
     });
   }*/

  // ============================================================
  // DELETE ALL STEPS IN A CAMPAIGN
  // ============================================================
  /*removeByCampaign(campaignId: string) {
    return this.prisma.campaignStep.deleteMany({
      where: { campaignId },
    });
  }*/

  // ============================================================
  // FIND STEPS BY TENANT (via campaign)
  // ============================================================
  findByTenant(tenantId: string) {
    return this.prisma.campaignStep.findMany({
      where: {
        isDeleted: false, // ✅ step not deleted
        campaign: {
          is: {
            businessId: tenantId,
            isDeleted: false, // ✅ campaign not deleted
          },
        },
      },
      include: {
        campaign: true,
        contact: true, // (optional – contact has no isDeleted now)
      },
      orderBy: { createdAt: 'desc' },
    });
  }

}
