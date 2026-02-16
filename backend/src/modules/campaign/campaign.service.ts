// src/modules/campaign/campaign.service.ts
import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { CampaignQueueService } from './campaign-queue.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { CreateCampaignStepDto } from '../campaign-step/dto/create-campaign-step.dto';

@Injectable()
export class CampaignsService {
  private readonly logger = new Logger(CampaignsService.name);
  constructor(
    private readonly prisma: PrismaService,
    private readonly queue: CampaignQueueService,
  ) {}

  // =====================================================================
  // CREATE CAMPAIGN
  // =====================================================================

async createCampaign(dto: CreateCampaignStepDto) {
  if (!dto.campaignId) {
    throw new BadRequestException('campaignId is required');
  }

  if (!dto.type) {
    throw new BadRequestException('type is required');
  }

  if (dto.type === 'message' && !dto.content) {
    throw new BadRequestException(
      'content is required when type is message',
    );
  }

  if (dto.type === 'template' && !dto.templateId) {
    throw new BadRequestException(
      'templateId is required when type is template',
    );
  }

  try {
    return await this.prisma.campaignStep.create({
      data: {
        campaignId: dto.campaignId,
        order: dto.order ?? 1,
        delay: dto.delay ?? 0,
        sendAfter: dto.sendAfter ?? 'immediately',
        type: dto.type,
        content: dto.type === 'message' ? dto.content ?? '' : '',
        templateId: dto.type === 'template' ? dto.templateId : null,
        templateData: null,
        contactId: dto.contactId ?? null,
      },
    });
  } catch (error) {
    // Prisma / business error → 400
    throw new BadRequestException(
      'Invalid campaign step data',
    );
  }
}


  async create(dto: CreateCampaignDto) {
    try {
      if (!dto.tenantId?.trim()) {
        throw new BadRequestException('tenantId is required');
      }

  const name = dto.name?.trim();

  if (!name) {
    throw new BadRequestException('Campaign name is required.');
  }

  if (name.length < 3 || name.length > 30) {
    throw new BadRequestException(
      'Campaign name must be between 3 and 30 characters.',
    );
  }


      const tenant = await this.validateTenantAndBusiness(
        dto.tenantId,
      );

      return await this.prisma.campaign.create({
        data: {
          name,
          status: 'draft',
          businessId: dto.tenantId, 
        },
      });
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      this.logger.error('Create campaign failed', error);
      throw new BadRequestException('Failed to create campaign. Please try again.');
    }
  }

  // =====================================================================
  // 🔒 TENANT + BUSINESS VALIDATION (PLACE IT HERE)
  // =====================================================================
  private async validateTenantAndBusiness(
    tenantId: string,
  ) {
    const isValidObjectId = (id: string) => /^[a-fA-F0-9]{24}$/.test(id);

    if (!isValidObjectId(tenantId)) {
      throw new BadRequestException('Invalid tenantId format.');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, businessId: true },
    });

    if (!tenant) {
      throw new NotFoundException('Invalid tenantId.');
    }

    return tenant;
  }



  // =====================================================================
  // GET ALL CAMPAIGNS
  // =====================================================================

  async findAll(tenantId?: string) {
    try {
      if (!tenantId?.trim()) {
        throw new BadRequestException('tenantId is required');
      }

      // ✅ validate tenant (format + existence)
      await this.validateTenantAndBusiness(tenantId);

      const campaigns = await this.prisma.campaign.findMany({
        where: {
          businessId: tenantId,
          isDeleted: false, 
        },
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: {
              subscribers: true,
              steps: true,
              messages: true,
            },
          },
        },
      });

    return campaigns.map((campaign: any) => ({
      ...campaign,
      subscribersCount: campaign._count?.subscribers ?? 0,
      stepsCount: campaign._count?.steps ?? 0,
      messagesCount: campaign._count?.messages ?? 0,
    }));

    } catch (error) {
    if (
      error instanceof BadRequestException ||
      error instanceof NotFoundException
    ) {
      throw error;
    }

    this.logger.error('Find campaigns failed', error);
    throw new BadRequestException('Failed to fetch campaigns. Please try again.');
  }
  }

  // =====================================================================
  // GET SINGLE CAMPAIGN
  // =====================================================================

  async findOne(id: string) {
    try {
      // -------------------------------
      // Validate campaignId format
      // -------------------------------
      const isValidObjectId = (val: string) => /^[a-fA-F0-9]{24}$/.test(val);

      if (!isValidObjectId(id)) {
        throw new BadRequestException('Invalid campaignId format.');
      }

      // -------------------------------
      // Fetch campaign
      // -------------------------------
    const campaign = await this.prisma.campaign.findFirst({
      where: { id, isDeleted: false },
      include: {
        steps: { where: { isDeleted: false } },
        subscribers: { where: { isDeleted: false } },
      },
    });


      if (!campaign) {
        throw new NotFoundException('Campaign not found.');
      }

      return campaign;
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      this.logger.error('Get campaign by ID failed', error);

      throw new BadRequestException('Failed to fetch campaign. Please try again.');
    }
  }

  // =====================================================================
  // DELETE CAMPAIGN
  // =====================================================================
    async remove(id: string) {
      // -----------------------------------
      // Validate campaignId
      // -----------------------------------
      if (!/^[a-fA-F0-9]{24}$/.test(id)) {
        throw new BadRequestException('Invalid campaignId format.');
      }

      // -----------------------------------
      // Ensure campaign exists & not deleted
      // -----------------------------------
      const campaign = await this.prisma.campaign.findFirst({
        where: {
          id,
          isDeleted: false,
        },
        select: { id: true },
      });

      if (!campaign) {
        throw new NotFoundException('Campaign not found.');
      }

      // -----------------------------------
      // CASCADE SOFT DELETE (TRANSACTION)
      // -----------------------------------
      await this.prisma.$transaction([
        // 1️⃣ Campaign
        this.prisma.campaign.update({
          where: { id },
          data: { isDeleted: true },
        }),

        // 2️⃣ Campaign Steps
        this.prisma.campaignStep.updateMany({
          where: {
            campaignId: id,
            isDeleted: false,
          },
          data: { isDeleted: true },
        }),

        // 3️⃣ Campaign Contacts (subscribers)
        this.prisma.campaignContact.updateMany({
          where: {
            campaignId: id,
            isDeleted: false,
          },
          data: { isDeleted: true },
        }),

        // 4️⃣ Campaign Step Runs (IMPORTANT)
        this.prisma.campaignStepRun.updateMany({
          where: {
            campaignId: id,
            isDeleted: false,
          },
          data: { isDeleted: true },
        }),

        // 5️⃣ Campaign Messages (if used)
        this.prisma.campaignMessage.updateMany({
          where: {
            campaignId: id,
            isDeleted: false,
          },
          data: { isDeleted: true },
        }),
      ]);

      return {
        success: true,
        message: 'Campaign deleted successfully.',
      };
    }
  // =====================================================================
  // CREATE STEP — (compatible with runner & WhatsApp service)
  // =====================================================================

async createStep(campaignId: string, dto: CreateCampaignStepDto) {
  try {
    return await this.prisma.campaignStep.create({
      data: {
        campaignId,
        order: dto.order ?? 1,
        delay: dto.delay ?? 0,
        sendAfter: dto.sendAfter ?? 'immediately',
        type: dto.type,
        content: dto.type === 'message' ? dto.content ?? '' : '',
        templateId: dto.type === 'template' ? dto.templateId : null,
        templateData: null,
        contactId: dto.contactId ?? null,
      },
    });
  } catch (error) {
    // Known validation / prisma errors
    if (error.code === 'P2002') {
      throw new BadRequestException(
        'Campaign step already exists with the same order',
      );
    }

    throw new BadRequestException('Failed to create campaign step. Please try again.');
  }
}


  // =====================================================================
  // GET STEPS
  // =====================================================================

  async getSteps(campaignId: string) {
    try {
      const steps = await this.prisma.campaignStep.findMany({
        where: { campaignId, isDeleted: false },
        orderBy: { createdAt: 'desc' },
      });

      return steps;
    } catch (error) {
      throw new BadRequestException('Failed to fetch campaign steps. Please try again.');
    }
  }

  // =====================================================================
  // UPDATE STEP
  // =====================================================================
  /*async updateStep(stepId: string, dto: UpdateCampaignStepDto) {
    return this.prisma.campaignStep.update({
      where: { id: stepId },
      data: {
        order: dto.order,
        delay: dto.delay,
        sendAfter: dto.sendAfter,
        type: dto.type,
        content: dto.type === 'message' ? dto.content : undefined,
        templateId: dto.type === 'template' ? dto.templateId : undefined,
        templateData: undefined,
      },
    });
  }*/

  // =====================================================================
  // DELETE STEP
  // =====================================================================

  async removeStep(stepId: string) {
    const step = await this.prisma.campaignStep.findFirst({
      where: { id: stepId, isDeleted: false },
      select: { id: true },
    });

    if (!step) {
      throw new NotFoundException('Campaign step not found');
    }

    await this.prisma.campaignStep.update({
      where: { id: stepId },
      data: { isDeleted: true },
    });
  }

  // =====================================================================
  // SCHEDULE FULL CAMPAIGN — SAFE BULK QUEUING
  // =====================================================================
  async scheduleCampaign(campaignId: string, date: Date, tenantId: string) {
    const contacts = await this.prisma.campaignContact.findMany({
      where: { campaignId, isDeleted: false },
    });

    const steps = await this.prisma.campaignStep.findMany({
      where: { campaignId, isDeleted: false },
      orderBy: { createdAt: 'desc' },
    });

    const normalizedSteps = steps.map((s) => ({
      id: s.id,
      delay: typeof s.delay === 'number' ? s.delay : 0,
    }));

    await this.queue.enqueueCampaign(
      campaignId,
      contacts.map((x) => ({ contactId: x.contactId })),
      normalizedSteps,
      tenantId,
    );

    this.logger.log(`📅 Campaign scheduled: ${campaignId}`);
  }

  // =====================================================================
  // ADD SUBSCRIBERS FROM GROUP
  // =====================================================================
  async addSubscribersFromGroup(
    campaignId: string,
    groupId: string,
    tenantId: string,
  ) {
    try {
      const isValidObjectId = (id: string) => /^[a-fA-F0-9]{24}$/.test(id);

      if (!isValidObjectId(campaignId)) {
        throw new BadRequestException('Invalid campaignId format.');
      }

      if (!isValidObjectId(groupId)) {
        throw new BadRequestException('Invalid contactGroupId format.');
      }

      if (!isValidObjectId(tenantId)) {
        throw new BadRequestException('Invalid tenantId format.');
      }

      // ✅ Validate tenant
      const tenant = await this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, businessId: true },
      });

      if (!tenant) {
        throw new NotFoundException('Invalid tenantId.');
      }

    // ✅ Validate campaign (Meta businessId comparison)
    const campaign = await this.prisma.campaign.findFirst({
      where: {
        id: campaignId,
        isDeleted: false,
      },
      select: { id: true, businessId: true },
    });

      if (!campaign) {
        throw new NotFoundException('Campaign not found.');
      }

      if (campaign.businessId !== tenantId) {
        throw new BadRequestException(
          'Campaign does not belong to this tenant.',
        );
      }

      // ✅ Validate group belongs to tenant (ObjectId comparison)
      const group = await this.prisma.group.findUnique({
        where: { id: groupId },
        select: { id: true, businessId: true },
      });

      if (!group) {
        throw new NotFoundException('Contact group not found.');
      }

      if (group.businessId !== tenantId) {
        throw new BadRequestException(
          'Contact group does not belong to this tenant.',
        );
      }

      // ✅ Fetch contacts using tenantId (ObjectId)
      const contacts = await this.prisma.contact.findMany({
        where: {
          businessId: tenantId, // ✅ CORRECT
          groups: { some: { groupId } },
        },
        select: { id: true },
      });

      if (!contacts.length) {
        throw new BadRequestException(
          'No contacts found in this contact group.',
        );
      }

      let added = 0;

      for (const c of contacts) {
        const exists = await this.prisma.campaignContact.findFirst({
          where: {
            campaignId,
            contactId: c.id,
          },
        });

        if (!exists) {
          await this.prisma.campaignContact.create({
            data: {
              campaignId,
              contactId: c.id,
            },
          });
          added++;
        }
      }

      return {
        success: true,
        message: `${added} subscribers added successfully.`,
        added,
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

    this.logger.error('Add subscribers from group failed', error);
    throw new BadRequestException('Failed to add subscribers from group. Please try again later.');
  }
}

  // =====================================================================
  // RUN STEP NOW
  // =====================================================================
  async runStepNow(campaignId: string, stepId: string) {
    const campaign = await this.prisma.campaign.findFirst({
      where: {
        id: campaignId,
        isDeleted: false,
      },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');

    const contacts = await this.prisma.campaignContact.findMany({
      where: {
        campaignId,
        isDeleted: false,
      },
    });


    if (!contacts.length)
      throw new BadRequestException('No subscribers available');

    for (const c of contacts) {
      await this.queue.enqueueJob(
        campaignId,
        c.contactId,
        stepId,
        campaign.businessId,
        0,
      );
    }

    return { message: `Step queued for ${contacts.length} contacts` };
  }

  // =====================================================================
  // SCHEDULE A SINGLE STEP
  // =====================================================================
  async scheduleStepForCampaign(
    campaignId: string,
    stepId: string,
    delayMinutes: number,
  ) {
    const campaign = await this.prisma.campaign.findFirst({
      where: {
        id: campaignId,
        isDeleted: false,
      },
    });
    if (!campaign) throw new NotFoundException('Campaign not found');

    const contacts = await this.prisma.campaignContact.findMany({
      where: {
        campaignId,
        isDeleted: false,
      },
    });

    if (!contacts.length)
      throw new BadRequestException('No subscribers available');

    const delayMs = Math.max(0, delayMinutes * 60000);

    for (const c of contacts) {
      await this.queue.enqueueJob(
        campaignId,
        c.contactId,
        stepId,
        campaign.businessId,
        delayMs,
      );
    }

    return { message: `Step scheduled in ${delayMinutes} minutes` };
  }

  // =====================================================================
  // GET STEP STATUS
  // =====================================================================

  async getStepStatus(
    campaignId: string,
    tenantId: string,
    stepId?: string,
  ) {
    const isValidObjectId = (id: string) =>
      /^[a-fA-F0-9]{24}$/.test(id);

    if (!isValidObjectId(campaignId))
      throw new BadRequestException('Invalid campaignId');

    if (!tenantId) {
      throw new BadRequestException('tenantId is required');
    }

    if (!isValidObjectId(tenantId)) {
      throw new BadRequestException('Invalid tenantId format');
    }

    if (stepId && !isValidObjectId(stepId))
      throw new BadRequestException('Invalid stepId');

    // 🔒 VERIFY campaign belongs to tenant
    const campaign = await this.prisma.campaign.findFirst({
      where: {
        id: campaignId,
        businessId: tenantId, // ✅ tenantId stored here
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!campaign) {
      throw new NotFoundException(
        'Campaign not found for this tenant',
      );
    }

    // ✅ TENANT-SAFE QUERY
    return this.prisma.campaignStepRun.findMany({
      where: {
        campaignId,
        ...(stepId ? { stepId } : {}),
        campaign: {
          is: {
            businessId: tenantId,
            isDeleted: false,
          },
        },

      },
      include: {
        contact: true,
        step: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // =====================================================================
  // RETRY FAILED STEP
  // =====================================================================
  async retryStep(campaignId: string, stepRunId: string) {
    try {
      const isValidObjectId = (id: string) => /^[a-fA-F0-9]{24}$/.test(id);

      // -------------------------------
      // Validate IDs
      // -------------------------------
      if (!isValidObjectId(campaignId)) {
        throw new BadRequestException('Invalid campaignId format.');
      }

      if (!isValidObjectId(stepRunId)) {
        throw new BadRequestException('Invalid stepRunId format.');
      }

      // -------------------------------
      // Ensure campaign exists
      // -------------------------------
      const campaign = await this.prisma.campaign.findUnique({
        where: { id: campaignId },
        select: { id: true, businessId: true, status: true },
      });

      if (!campaign) {
        throw new NotFoundException('Campaign not found.');
      }

      // ✅ NEW: campaign must be failed
      if (campaign.status !== 'failed') {
        throw new BadRequestException(
          'Retry is allowed only for failed campaigns.',
        );
      }

      // -------------------------------
      // Ensure step run exists
      // -------------------------------
      const stepRun = await this.prisma.campaignStepRun.findFirst({
        where: { id: stepRunId, isDeleted: false },
      });


      if (!stepRun) {
        throw new NotFoundException('Step run not found.');
      }

      // -------------------------------
      // Ensure step run belongs to campaign
      // -------------------------------
      if (stepRun.campaignId !== campaignId) {
        throw new BadRequestException(
          'Step run does not belong to this campaign.',
        );
      }

      // -------------------------------
      // Allow retry only for FAILED runs
      // -------------------------------
      if (stepRun.status !== 'failed') {
        throw new BadRequestException('Only failed step runs can be retried.');
      }

      // -------------------------------
      // Enqueue retry
      // -------------------------------
      await this.queue.enqueueJob(
        campaignId,
        stepRun.contactId!,
        stepRun.stepId!,
        campaign.businessId,
        0,
      );

      return {
        success: true,
        message: 'Retry queued successfully.',
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }

      this.logger.error('Retry step failed', error);
      throw new BadRequestException('Failed to retry step. Please try again later.');
    }
  }

  // =====================================================================
  // GET BOT BY TENANT
  // =====================================================================
  // async findBotByTenant(tenantId: string) {
  //   const bot = await this.prisma.bot.findUnique({
  //     where: { tenantId },
  //   });
  //   if (!bot) throw new NotFoundException(`Bot not found for tenant ${tenantId}`);
  //   return bot;
  // }
  async findBotByTenant(tenantId: string) {
    const bot = await this.prisma.bot.findFirst({
      where: {
        tenantId,
        OR: [{ deletedAt: null }, { deletedAt: { isSet: false } }],
      },
    });
    if (!bot)
      throw new NotFoundException(`Bot not found for tenant ${tenantId}`);
    return bot;
  }
}
