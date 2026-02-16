// src/modules/template/template.service.ts
import {
  Injectable,
  BadRequestException,
  HttpException,
  ConflictException,
  HttpStatus,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import axios from 'axios';
import * as fs from 'fs/promises';
import fss from 'fs';
import * as mime from 'mime-types';
import { basename, join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { Category, Status, Template } from '@prisma/client';
import { CreateTemplateDto } from './dto/create-template.dto';
import { UpdateTemplateDto } from './dto/update-template.dto';
import { InternalTemplateUpdateDto } from './dto/internal-template-update.dto';
import { ObjectId } from 'bson';
import { GetAccountDetails } from '../../shared/services/getAccountDetails.service';
import { instanceToPlain } from 'class-transformer';
import FormData from 'form-data';

@Injectable()
export class TemplateService {
  // softDelete(id: string) {
  //   throw new Error('Method not implemented.');
  // }
  private readonly logger = new Logger(TemplateService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly getAccount: GetAccountDetails,
  ) {}

  //const account = await this.getAccount.getAccountDetails('68f0c99567d62b6b877cf00c');

  /**
   * createFullTemplate
   * - Accepts template payload (may contain header references as filenames or client paths)
   * - Uploads referenced media from server /Uploads/<filename> to Meta (IMAGE|VIDEO|DOCUMENT)
   * - Replaces header_handle with Meta media handle for submission
   * - Submits template to WhatsApp Graph API
   * - Fetches final resolved template details (header_url)
   * - Replaces handle with final header_url and saves template to DB
   */

  async generateWhatsAppMediaId(
  filename: string,
  businessId: string,
): Promise<string> {
  const account = await this.getAccount.getAccountDetails(businessId);

  const PHONE_NUMBER_ID = account.phoneNumberId;
  const ACCESS_TOKEN = account.accessToken;

  const filePath = join(process.cwd(), 'uploads', basename(filename));

  const buffer = await fs.readFile(filePath);
  const mimeType = mime.lookup(filePath) || 'application/octet-stream';

  const form = new FormData();
  form.append('messaging_product', 'whatsapp');
  form.append('type', mimeType);
  form.append('file', buffer, {
    filename: basename(filePath),
    contentType: mimeType,
  });

  const resp = await axios.post(
    `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/media`,
    form,
    {
      headers: {
        Authorization: `Bearer ${ACCESS_TOKEN}`,
        ...form.getHeaders(),
      },
      maxBodyLength: Infinity,
    },
  );

  if (!resp?.data?.id) {
    throw new BadRequestException('WhatsApp media_id not returned');
  }

  return resp.data.id; // ✅ THIS IS THE MEDIA ID
}

  async createFullTemplate(args: { payload: any }) {

    console.log('whatapptemplatesee1:');
    // console.log('getread' + account);
    // console.log('getread:', JSON.stringify(account, null, 2));
    const { payload } = args;

    const {
      name,
      language,
      category,
      components = [],
      values = {},
      businessId,
      createdBy,
    } = payload;
      if (!ObjectId.isValid(businessId)) {
  throw new BadRequestException('Invalid businessId');
}
    const account = await this.getAccount.getAccountDetails(businessId);
    this.logger.log(`Fetched account access token: ${account.accessToken}`);
    if (!name) throw new BadRequestException('name is required');
    if (!language) throw new BadRequestException('language is required');
    if (!category) throw new BadRequestException('category is required');
    if (!businessId) throw new BadRequestException('businessId is required');
const exists = await this.isNameExists(name, language, businessId);
if (exists) {
  throw new ConflictException('Template name already taken');
}
console.log('whatapptemplatesee:2');
    // Convert category string -> Prisma Category enum
    const prismaCategory = Category[category as keyof typeof Category];
    if (!prismaCategory) {
      throw new BadRequestException(
        `Invalid category. Allowed: ${Object.keys(Category).join(', ')}`,
      );
    }

    // Cache local filename -> media handle to avoid duplicate uploads
    const mediaHandleCache: Record<string, string> = {};

    /**
     * uploadToMeta(filename)
     * - filename: only the file name (basename). We always resolve to /Uploads/<filename>
     * - returns: Meta media handle (string)
     */

    const uploadToMeta = async (filename: string): Promise<string> => {
      const safeName = basename(filename);
      if (mediaHandleCache[safeName]) return mediaHandleCache[safeName];

      const filePath = join(process.cwd(), 'uploads', safeName);

      try {
        await fs.access(filePath);
      } catch {
        throw new BadRequestException(
          `Uploaded file missing on server: ${filePath}. Ensure frontend sends filename returned by upload endpoint.`,
        );
      }
//console.log('whatapptemplatesee3:',whatsappComponents);
      const buffer = await fs.readFile(filePath);
      const stats = await fs.stat(filePath);
      let fileType = mime.lookup(filePath) || 'application/octet-stream';
      const fileNameOnly = basename(filePath);

      // Normalize a couple of known types if required
      if (fileType === 'application/mp4') fileType = 'video/mp4';

      this.logger.log(
        `Uploading to Meta: ${fileNameOnly} (${fileType}, ${stats.size} bytes)`,
      );

      const mediaAppId = process.env.MEDIA_UPLOAD_APP_ID || '1993704728113442';

      // 1) start upload session
      let sessionResp;
      try {
        sessionResp = await axios.post(
          `https://graph.facebook.com/v23.0/${mediaAppId}/uploads`,
          {
            file_length: stats.size,
            file_type: fileType,
            file_name: fileNameOnly,
          },
          {
            headers: {
              Authorization: `Bearer ${account.accessToken}`,
              'Content-Type': 'application/json',
            },
            timeout: 60000,
          },
        );
      } catch (err: any) {
        this.logger.error(
          'Failed to start media upload session',
          err.response?.data || err.message,
        );
        throw new BadRequestException(
          'Failed to start media upload session: ' +
            (err.response?.data?.error?.message || err.message),
        );
      }

      const sessionId = sessionResp?.data?.id;
      if (!sessionId) {
        throw new BadRequestException('Meta upload session id missing');
      }

      // 2) upload the binary
      let uploadResp;
      try {
        uploadResp = await axios.post(
          `https://graph.facebook.com/v23.0/${sessionId}`,
          buffer,
          {
            headers: {
              Authorization: `Bearer ${account.accessToken}`,
              'Content-Type': 'application/octet-stream',
            },
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
            timeout: 120000,
          },
        );
      } catch (err: any) {
        this.logger.error(
          'Failed to upload binary',
          err.response?.data || err.message,
        );
        throw new BadRequestException(
          'Failed to upload media binary to Meta: ' +
            (err.response?.data?.error?.message || err.message),
        );
      }

      console.log("Mediaid want:",uploadResp);

     const handle = uploadResp?.data?.h;
      if (!handle) {
        throw new BadRequestException('Meta did not return a media handle');
      }

      mediaHandleCache[safeName] = handle;
      this.logger.log(`Media handle received for ${safeName}: ${handle}`);
      return handle;
    };

    // Build WhatsApp components, uploading local files when HEADER is media
    const whatsappComponents: any[] = [];

    for (const comp of components) {
      // HEADER
     if (comp.type === 'HEADER') {
  if (comp.format === 'TEXT') {
    whatsappComponents.push({
      type: 'HEADER',
      format: 'TEXT',
      text: comp.text || '',
      example: comp.example?.header_text
        ? { header_text: comp.example.header_text }
        : undefined,
    });
  } else if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(comp.format)) {
    const headerRef = comp.example?.header_handle?.[0];
    if (!headerRef) {
      throw new BadRequestException(
        'HEADER media requires example.header_handle[0]',
      );
    }

    const filename = basename(headerRef);
    const handle = await uploadToMeta(filename);

    // 🔥 IMPORTANT: DO NOT carry over any old example fields
    whatsappComponents.push({
      type: 'HEADER',
      format: comp.format,
      example: {
        header_handle: [handle],
      },
    });
  }
  continue;
}

      // BODY
if (comp.type === 'BODY') {
  const rawBodyText = comp.example?.body_text;

  let finalBodyText;

  if (Array.isArray(rawBodyText)) {
    // if already 2D, keep it
    finalBodyText = Array.isArray(rawBodyText[0])
      ? rawBodyText
      : [rawBodyText];
  }

  whatsappComponents.push({
    type: 'BODY',
    text: sanitizeText(comp.text || ''),
    ...(finalBodyText
      ? { example: { body_text: finalBodyText } }
      : {}),
  });

  continue;
}



      // FOOTER
      if (comp.type === 'FOOTER') {
        whatsappComponents.push({
          type: 'FOOTER',
          text: comp.text || '',
        });
        continue;
      }

      // BUTTONS
      if (comp.type === 'BUTTONS') {
        if (!Array.isArray(comp.buttons)) {
          throw new BadRequestException(
            'BUTTONS component must include buttons array',
          );
        }
        whatsappComponents.push({
          type: 'BUTTONS',
          buttons: comp.buttons.map((b: any) => ({
            type: b.type,
            text: b.label || b.text || '',
            url: b.type === 'URL' ? b.url : undefined,
            phone_number:
              b.type === 'PHONE_NUMBER' ? b.phone || b.phone_number : undefined,
          })),
        });
        continue;
      }

      // Fallback: include unknown components as-is
      whatsappComponents.push(comp);
    }

    // Basic validation
    if (!Array.isArray(whatsappComponents) || whatsappComponents.length === 0) {
      throw new BadRequestException('No components specified for template');
    }
console.log('whatapptemplatesee:',whatsappComponents);
    // Submit template to Meta
    let createResp: any;
    try {
      console.log("neeeeeee1",account.businessId);
      createResp = await axios.post(
        `https://graph.facebook.com/v23.0/${account.businessId}/message_templates`,
        {
          name,
          language,
          category,
          messaging_product: 'whatsapp',
          components: whatsappComponents,
        },
        {
          headers: {
            Authorization: `Bearer ${account.accessToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 60000,
        },
      );
      console.log("neeeeeee",createResp);
      this.logger.log(
        'Template submitted to Meta: ' + JSON.stringify(createResp.data),
      );
    } catch (err: any) {
      this.logger.error(
        'Template submission failed',
        err.response?.data || err.message,
      );
      throw new BadRequestException(
        err.response?.data?.error?.message || err.response?.data || err.message,
      );
    }

    // Fetch resolved template details (to obtain header_url)
    let metaDetails: any = null;
    try {
      const detailsResp = await axios.get(
        `https://graph.facebook.com/v23.0/${account.businessId}/message_templates`,
        {
          params: { name, language },
          headers: {
            Authorization: `Bearer ${account.accessToken}`,
          },
          timeout: 60000,
        },
      );
      metaDetails = detailsResp.data?.data?.[0] ?? null;
      this.logger.log(
        'Fetched template details from Meta: ' + JSON.stringify(metaDetails),
      );
    } catch (err: any) {
      this.logger.warn(
        'Unable to fetch resolved template details from Meta. Will save using handles',
        err?.message || err,
      );
    }

    // Replace header_handle with header_url (if Meta provided final URLs)
// Replace Meta URL with LOCAL URL before saving to DB
if (metaDetails && Array.isArray(metaDetails.components)) {
  const localHeader = whatsappComponents.find(
    c => c.type === 'HEADER' && c.example?.header_handle,
  );

  if (localHeader) {
    const headerRef = components.find(
      c => c.type === 'HEADER' && c.example?.header_handle,
    )?.example?.header_handle?.[0];

    if (headerRef) {
      const filename = basename(headerRef);
      localHeader.example = { header_handle: [filename] };
    }
  }
}



    // Save final template to DB (components will contain header_url if available)
    const created = await this.prisma.template.create({
      data: {
        name,
        language,
        category: prismaCategory,
        businessId,
        status: Status.PENDING,
        components: whatsappComponents.map((c) => ({ ...c })),
        createdById: createdBy || undefined,
      },
    });

    

    return {
      status: 'success',
      template: created,
      meta: createResp.data,
      resolved: metaDetails,
    };
  }

  /* ------------------------
     Cron + CRUD methods (unchanged)
     ------------------------ */

  async getPendingTemplates(): Promise<Template[]> {
    return this.prisma.template.findMany({
      where: { status: Status.PENDING },
    });
  }

  // async isNameExists(name: string, language: string): Promise<boolean> {
  //   const tpl = await this.prisma.template.findFirst({
  //     where: { name, language },
  //   });
  //   return !!tpl;
  // }

  async isNameExists(
  name: string,
  language: string,
  businessId: string
): Promise<boolean> {
  const tpl = await this.prisma.template.findFirst({
    where: {
      name,
      language,
      businessId,
    },
  });

  return !!tpl;
}


  async checkIfApproved(
    templateName: string,
    language: string,
    businessId: string,
  ): Promise<string> {
    const accountt = await this.getAccount.getAccountDetails(businessId);
    try {
      const WABA_ID = process.env.WABA_ID;

      this.logger.log(
        `Fetched account access token checkup: ${accountt.businessId}`,
      );
      const resp = await axios.get(
        `https://graph.facebook.com/v18.0/${accountt.businessId}/message_templates`,
        {
          params: {
            name: templateName, // Meta will still return similar names
            language,
          },
          headers: {
            Authorization: `Bearer ${accountt.accessToken}`,
          },
        },
      );

      const list = resp.data?.data || [];

      // Filter EXACT match only
      const exact = list.find(
        (t) => t.name === templateName && t.language === language,
      );

      return exact?.status ?? 'NOT_FOUND';
    } catch (error) {
      console.error('Template status error:', error?.response?.data);
      return 'ERROR';
    }
  }

async markAsApproved(id: string) {
  const template = await this.prisma.template.findUnique({
    where: { id },
  });

  if (!template) {
    throw new NotFoundException('Template not found');
  }

  let sendMediaId: string | undefined;

  const headerComp = (template.components as any[]).find(
    c => c.type === 'HEADER' && c.example?.header_handle?.[0],
  );

  if (headerComp) {
    const filename = basename(headerComp.example.header_handle[0]);

    try {
      sendMediaId = await this.generateWhatsAppMediaId(
        filename,
        template.businessId,
      );

      this.logger.log(
        `WhatsApp send media_id generated for template ${id}: ${sendMediaId}`,
      );
    } catch (err) {
      this.logger.error(
        `Failed to generate send media_id for template ${id}`,
        err,
      );
      throw new BadRequestException(
        'Template approved, but media upload for sending failed',
      );
    }
  }

  const updated = await this.prisma.template.update({
    where: { id },
    data: {
      status: Status.APPROVED,
      ...(sendMediaId ? { sendMediaId } : {}),
    },
  });

  return {
    message: 'Template approved successfully',
    templateId: updated.id,
    sendMediaId: updated.sendMediaId ?? null,
  };
}

  async markAsRejected(id: string) {
    return this.prisma.template.update({
      where: { id },
      data: { status: Status.REJECTED },
    });
  }

  async create(dto: CreateTemplateDto, userId: string) {
    const { components, ...rest } = dto;

    return this.prisma.template.create({
      data: {
        ...rest,

        // 🔥 Deep conversion (works with nested example fields)
        components: components
          ? components.map((c) => JSON.parse(JSON.stringify(c)))
          : [],

        createdBy: { connect: { id: userId } },
      },
    });
  }

async findAll(businessId: string) {
  if (!ObjectId.isValid(businessId)) {
    throw new BadRequestException('Invalid businessId');
  }

  return this.prisma.template.findMany({
    where: {
      businessId,
      isDeleted: false, // ✅ only non-deleted
    },
    orderBy: {
      createdAt: 'desc', // optional but recommended
    },
  });
}


  async findOne(id: string) {
    const tpl = await this.prisma.template.findUnique({ where: { id } });
    if (!tpl)
      throw new HttpException('Template not found', HttpStatus.NOT_FOUND);
    return tpl;
  }

  async findByStatus(status: string) {
    return this.prisma.template.findMany({
      where: { status: status as Status },
    });
  }

  async update(id: string, dto: UpdateTemplateDto) {
    const { components, ...rest } = dto;

    return this.prisma.template.update({
      where: { id },
      data: {
        ...rest,

        ...(components
          ? {
              components: components.map(
                (c) => JSON.parse(JSON.stringify(c)), // 🔥 DEEP FIX
              ),
            }
          : {}),
      },
    });
  }
async checkAndFinalizeTemplate(id: string) {
  // 1️⃣ Get template from DB
  const template = await this.prisma.template.findUnique({
    where: { id },
  });

  if (!template) {
    throw new NotFoundException('Template not found');
  }

  // 2️⃣ Already finalized → return immediately
  if (template.status === Status.APPROVED && template.sendMediaId) {
    return {
      status: 'APPROVED',
      message: 'Template already approved and ready',
      sendMediaId: template.sendMediaId,
    };
  }

  // 3️⃣ Ask Meta for current status
  const metaStatus = await this.checkIfApproved(
    template.name,
    template.language,
    template.businessId,
  );

  // 4️⃣ Still pending
  if (metaStatus === 'PENDING') {
    return {
      status: 'PENDING',
      message: 'Template is still under review by Meta',
    };
  }

  // 5️⃣ Rejected
  if (metaStatus === 'REJECTED') {
    await this.prisma.template.update({
      where: { id },
      data: { status: Status.REJECTED },
    });

    return {
      status: 'REJECTED',
      message: 'Template rejected by Meta',
    };
  }

  // 6️⃣ Approved → generate sendMediaId ONCE
  if (metaStatus === 'APPROVED') {
    let sendMediaId: string | undefined;

    const headerComp = (template.components as any[]).find(
      c => c.type === 'HEADER' && c.example?.header_handle?.[0],
    );

    if (headerComp) {
      const filename = basename(headerComp.example.header_handle[0]);
      sendMediaId = await this.generateWhatsAppMediaId(
        filename,
        template.businessId,
      );
    }

    const updated = await this.prisma.template.update({
      where: { id },
      data: {
        status: Status.APPROVED,
        ...(sendMediaId ? { sendMediaId } : {}),
      },
    });

    return {
      status: 'APPROVED',
      message: 'Template approved and finalized',
      sendMediaId: updated.sendMediaId ?? null,
    };
  }

  // 7️⃣ Safety fallback
  return {
    status: 'UNKNOWN',
    message: 'Unexpected Meta response',
    metaStatus,
  };
}

async softDelete(id: string) {
  if (!id || typeof id !== 'string') {
    throw new BadRequestException('invalid template id');
  }

  const template = await this.prisma.template.findFirst({
    where: { id, isDeleted: false },
  });

  if (!template) {
    throw new NotFoundException('template not found or already deleted');
  }

  await this.prisma.template.update({
    where: { id },
    data: {
      isDeleted: true,
      deletedAt: new Date(),
    },
  });

  // ✅ Explicit response
  return {
    message: 'template deleted successfully',
  };
}


}
function sanitizeText(text: string): string {
  return text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .trim();
}