import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosError } from 'axios';
import { PrismaService } from '../prisma/prisma.service';
import { decrypt } from 'src/utils/crypto';

// Pre-approved uploaded header media IDs
const IMAGE_ID = '1490816278658944';
const VIDEO_ID = '1814511049185269';
const DOCUMENT_ID = '865796242657896';

interface WhatsAppTenantConfig {
  id: string;
  phoneNumberId: string;
  accessToken: string;
}

@Injectable()
export class WhatsAppService {
  private readonly logger = new Logger(WhatsAppService.name);
  private readonly apiVersion: string;
  private readonly baseUrl: string;

  // Feature toggles (controlled via env)
  private readonly enableContactCheck: boolean;
  private readonly enableHumanDelay: boolean;
  private readonly enableRetry: boolean;

  constructor(private readonly prisma: PrismaService) {
    this.apiVersion = process.env.WHATSAPP_API_VERSION || 'v23.0';
    this.baseUrl = process.env.WHATSAPP_BASE_URL || 'https://graph.facebook.com';

    this.enableContactCheck =
      (process.env.WHATSAPP_ENABLE_CONTACT_CHECK || 'false').toLowerCase() ===
      'true';

    this.enableHumanDelay =
      (process.env.WHATSAPP_ENABLE_HUMAN_DELAY || 'true').toLowerCase() ===
      'true';

    this.enableRetry =
      (process.env.WHATSAPP_ENABLE_RETRY || 'true').toLowerCase() === 'true';

    this.logger.log(
      `📞 WhatsAppService Initialized → API v${this.apiVersion} | ContactCheck=${this.enableContactCheck} | HumanDelay=${this.enableHumanDelay} | Retry=${this.enableRetry}`,
    );
  }

  // =========================================================
  // SEND TEXT MESSAGE
  // =========================================================
  async sendTextMessage(
    phone: string,
    text: string,
    tenantId: string,
  ): Promise<string> {
    const tenant = await this.getTenantConfig(tenantId);
    if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

    const normalizedPhone = this.normalizePhone(phone);
    console.log('📞 Normalized Phone:', normalizedPhone);
    const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: 'text',
      text: { body: text },
    };

    if (this.enableHumanDelay) {
      await this.simulateHumanDelay('text');
    }

    try {
      console.log(payload)
      const res = await this.callWithRetry(
        () =>
          axios.post(url, payload, {
            headers: {
              Authorization: `Bearer ${tenant.accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
        `SEND_TEXT → ${normalizedPhone}`,
      );

      const msgId = res.data?.messages?.[0]?.id;
      if (!msgId) throw new Error('No provider message id returned from WhatsApp');
      return msgId;
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'WhatsApp sendTextMessage failed';
      this.logger.error(`❌ TEXT FAILED → ${normalizedPhone}: ${msg}`);
      throw new Error(msg);
    }
  }

  // =========================================================
  // SEND MEDIA MESSAGE (URL)
  // =========================================================
  // async sendMediaMessage(
  //   phone: string,
  //   mediaType: 'image' | 'video' | 'audio' | 'document',
  //   mediaUrlOrId: string,
  //   caption: string,
  //   tenantId: string,
  // ): Promise<string> {
  //   const tenant = await this.getTenantConfig(tenantId);
  //   if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

  //   const normalizedPhone = this.normalizePhone(phone);
  //   const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

  //   // 1️⃣ Construct Payload
  //   const payload: any = {
  //     messaging_product: 'whatsapp',
  //     to: normalizedPhone,
  //     type: mediaType,
  //   };

  //   const isUrl = mediaUrlOrId && mediaUrlOrId.startsWith('http');
  //   const mediaObj: any = {};
  //   if (isUrl) {
  //     mediaObj.link = mediaUrlOrId;
  //   } else {
  //     mediaObj.id = mediaUrlOrId;
  //   }

  //   if (mediaType === 'image') {
  //     payload.image = { ...mediaObj, caption: caption || undefined };
  //   } else if (mediaType === 'video') {
  //     payload.video = { ...mediaObj, caption: caption || undefined };
  //   } else if (mediaType === 'audio') {
  //     payload.audio = mediaObj;
  //   } else if (mediaType === 'document') {
  //     payload.document = {
  //       ...mediaObj,
  //       caption: caption || undefined,
  //       filename: isUrl ? mediaUrlOrId.split('/').pop() : 'document',
  //     };
  //   }

  //   if (this.enableHumanDelay) {
  //     await this.simulateHumanDelay('text'); // Reuse text delay for now
  //   }

  //   // 2️⃣ Send to Meta
  //   try {
  //     const res = await this.callWithRetry(
  //       () =>
  //         axios.post(url, payload, {
  //           headers: {
  //             Authorization: `Bearer ${tenant.accessToken}`,
  //             'Content-Type': 'application/json',
  //           },
  //         }),
  //       `SEND_MEDIA(${mediaType}) → ${normalizedPhone}`,
  //     );

  //     const msgId = res.data?.messages?.[0]?.id;
  //     if (!msgId) throw new Error('No provider message id returned');
  //     return msgId;
  //   } catch (err: any) {
  //     const msg =
  //       err?.response?.data?.error?.message ||
  //       err?.message ||
  //       'WhatsApp sendMediaMessage failed';
  //     this.logger.error(`❌ MEDIA FAILED → ${normalizedPhone}: ${msg}`);
  //     throw new Error(msg);
  //   }
  // }

  // =========================================================
  // SEND MEDIA BY MEDIA ID (OFFICIAL WAY)
  // =========================================================
  async sendMediaById(
    phone: string,
    mediaType: 'image' | 'video' | 'audio' | 'document',
    mediaId: string,
    caption: string,
    tenantId: string,
    filename?: string,
  ): Promise<string> {
    const tenant = await this.getTenantConfig(tenantId);
    if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

    const normalizedPhone = this.normalizePhone(phone);
    const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

    const payload: any = {
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: mediaType,
      [mediaType]: {
        id: mediaId,
      },
    };

    if (mediaType === 'document' && filename) {
      payload.document.filename = filename;
    }
    console.log(payload);

    // caption allowed only for image / video / document
    if (caption && mediaType !== 'audio') {
      payload[mediaType].caption = caption;
    }

    if (this.enableHumanDelay) {
      await this.simulateHumanDelay('text');
    }

    try {
      const res = await this.callWithRetry(
        () =>
          axios.post(url, payload, {
            headers: {
              Authorization: `Bearer ${tenant.accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
        `SEND_MEDIA_ID(${mediaType}) → ${normalizedPhone}`,
      );

      const msgId = res.data?.messages?.[0]?.id;
      if (!msgId) throw new Error('No provider message id returned');
      return msgId;
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        'WhatsApp sendMediaById failed';

      this.logger.error(`❌ MEDIA-ID FAILED → ${normalizedPhone}: ${msg}`);
      throw new Error(msg);
    }
  }


  // =========================================================
  // SEND TEMPLATE MESSAGE
  // =========================================================
// =========================================================
// SEND TEMPLATE MESSAGE (FIXED + META SAFE)
// =========================================================
async sendTemplateMessageFromDB(
  tenantId: string,
  phone: string,
  templateId: string,
  contact: any,
  customComponents?: any[],
): Promise<string> {
  const tenant = await this.getTenantConfig(tenantId);
  if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

  const template = await this.prisma.template.findUnique({
    where: { id: templateId },
  });

  if (!template) throw new Error('Template not found');

  // ✅ ONLY APPROVED TEMPLATES CAN BE SENT
  if (template.status !== 'APPROVED') {
    throw new Error(`Template "${template.name}" is not approved`);
  }

  const normalizedPhone = this.normalizePhone(phone);

  const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

  // ======================================================
  // BUILD COMPONENTS SAFELY
  // ======================================================
  let components =
    customComponents ||
    this.buildTemplateComponents(template, contact);

  // 🔥 REMOVE EMPTY BODY PARAMETERS (META STRICT RULE)


  // ======================================================
  // BUILD META PAYLOAD
  // ======================================================
  const payload: any = {
    messaging_product: 'whatsapp',
    to: normalizedPhone,
    type: 'template',
    template: {
      name: template.name,
      language: { code: template.language || 'en_US' },
    },
  };

  // ✅ ONLY ADD COMPONENTS IF THEY EXIST
  if (components.length > 0) {
    payload.template.components = components;
  }

  // 🔥 DEBUG LOG (VERY IMPORTANT)
  this.logger.log(
    `📦 TEMPLATE PAYLOAD → ${normalizedPhone}\n${JSON.stringify(
      payload,
      null,
      2,
    )}`,
  );

  if (this.enableHumanDelay) {
    await this.simulateHumanDelay('template');
  }

  try {
    const res = await this.callWithRetry(
      () =>
        axios.post(url, payload, {
          headers: {
            Authorization: `Bearer ${tenant.accessToken}`,
            'Content-Type': 'application/json',
          },
        }),
      `SEND_TEMPLATE → ${normalizedPhone}`,
    );

    const msgId = res.data?.messages?.[0]?.id;

    if (!msgId) {
      throw new Error('No provider message id returned from WhatsApp');
    }

    this.logger.log(`✅ TEMPLATE SENT → ${normalizedPhone} | ${msgId}`);

    return msgId;
  } catch (err: any) {
    const axiosErr = err as AxiosError<any>;

    const errorMsg =
      axiosErr.response?.data?.error?.message ||
      axiosErr.message ||
      'Template send failed';

    const errorCode = axiosErr.response?.data?.error?.code;

    this.logger.error(
      `❌ TEMPLATE FAILED → ${normalizedPhone} | code=${errorCode} | ${errorMsg}`,
    );

    // ==========================================
    // FALLBACK TEXT FOR 131030 (NOT IN ALLOWED LIST)
    // ==========================================
    const isRecipientNotAllowed =
      errorCode === 131030 ||
      /Recipient phone number not in allowed list/i.test(errorMsg);

    if (isRecipientNotAllowed) {
      this.logger.warn(
        `⚠️ Template blocked. Falling back to TEXT for ${normalizedPhone}`,
      );

      const fallbackText = this.buildTemplateFallbackText(
        template,
        contact,
      );

      if (fallbackText) {
        return await this.sendTextMessage(
          normalizedPhone,
          fallbackText,
          tenantId,
        );
      }
    }

    throw new Error(errorMsg);
  }
}


  // =========================================================
  // SEND RAW TEMPLATE (By Name)
  // =========================================================
  async sendTemplateMessage(
    phone: string,
    templateName: string,
    languageCode: string = 'en_US',
    components: any[] = [],
    tenantId: string,
  ): Promise<string> {
    const tenant = await this.getTenantConfig(tenantId);
    if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

    const normalizedPhone = this.normalizePhone(phone);
    const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: languageCode },
        components,
      },
    };

    try {
      const res = await this.callWithRetry(
        () =>
          axios.post(url, payload, {
            headers: {
              Authorization: `Bearer ${tenant.accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
        `SEND_RAW_TEMPLATE → ${normalizedPhone}`,
      );

      return res.data?.messages?.[0]?.id;
    } catch (err: any) {
      const axiosErr = err as AxiosError<any>;
      const errorMsg = axiosErr.response?.data?.error?.message || axiosErr.message;
      throw new Error(errorMsg);
    }
  }

  // =========================================================
  // SEND INTERACTIVE BUTTONS
  // =========================================================
  async sendInteractiveButtons(
    phone: string,
    text: string,
    buttons: Record<string, string>, // key -> label
    tenantId: string,
  ): Promise<string> {
    const tenant = await this.getTenantConfig(tenantId);
    if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

    const normalizedPhone = this.normalizePhone(phone);
    const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

    // Limit to 3 buttons for Reply Buttons type
    const buttonKeys = Object.keys(buttons).slice(0, 3);
    const actionButtons = buttonKeys.map((key) => ({
      type: 'reply',
      reply: {
        id: key,
        title: buttons[key].substring(0, 20), // Max 20 chars for title
      },
    }));

    const payload = {
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: text },
        action: { buttons: actionButtons },
      },
    };

    try {
      const res = await this.callWithRetry(
        () =>
          axios.post(url, payload, {
            headers: {
              Authorization: `Bearer ${tenant.accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
        `SEND_BUTTONS → ${normalizedPhone}`,
      );
      return res.data?.messages?.[0]?.id;
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'Button send failed';
      this.logger.error(`❌ BUTTON FAILED → ${normalizedPhone}: ${msg}`);
      throw new Error(msg);
    }
  }

  // =========================================================
  // SEND INTERACTIVE LIST
  // =========================================================
  async sendInteractiveList(
    phone: string,
    text: string,
    buttonText: string,
    sections: { title: string; rows: { id: string; title: string; description?: string }[] }[],
    tenantId: string,
  ): Promise<string> {
    const tenant = await this.getTenantConfig(tenantId);
    if (!tenant) throw new Error('Tenant missing WhatsApp configuration');

    const normalizedPhone = this.normalizePhone(phone);
    const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/messages`;

    const payload = {
      messaging_product: 'whatsapp',
      to: normalizedPhone,
      type: 'interactive',
      interactive: {
        type: 'list',
        body: { text: text },
        action: {
          button: buttonText.substring(0, 20),
          sections: sections,
        },
      },
    };

    try {
      const res = await this.callWithRetry(
        () =>
          axios.post(url, payload, {
            headers: {
              Authorization: `Bearer ${tenant.accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
        `SEND_LIST → ${normalizedPhone}`,
      );
      return res.data?.messages?.[0]?.id;
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.message || 'List send failed';
      this.logger.error(`❌ LIST FAILED → ${normalizedPhone}: ${msg}`);
      throw new Error(msg);
    }
  }

  // =========================================================
  // TEMPLATE COMPONENT BUILDER
  // =========================================================
  private buildTemplateComponents(template: any, contact: any, customComponents?: any[]) {
    if (customComponents && customComponents.length > 0) return customComponents;
    const components: any[] = [];
    const blocks = Array.isArray(template.components) ? template.components : [];

    // HEADER
    const header = blocks.find((c) => c.type === 'HEADER');
    const headerComp = this.buildHeader(header, contact, template);

    if (headerComp) components.push(headerComp);

    // BODY
// BODY (META SAFE)
// ========================================
// BODY (META GUARANTEED BUILDER)
// ========================================
const body = blocks.find((c) => c.type === "BODY");

if (body) {
  let paramCount = 0;

  // 1️⃣ Try extracting from DB text
  if (body.text) {
    const matches = [...body.text.matchAll(/{{\s*(\d+)\s*}}/g)];
    paramCount = matches.length;
  }

  // 2️⃣ Try example.body_text
  if (!paramCount && body.example?.body_text?.length) {
    paramCount = body.example.body_text[0].length;
  }

  // ⭐ 3️⃣ FINAL FALLBACK (CRITICAL)
  // If template has BODY but no info → assume 1 param
  if (!paramCount) {
    paramCount = 1;
  }

  components.push({
    type: "body",
    parameters: Array.from({ length: paramCount }).map((_, i) => ({
      type: "text",
      text: this.resolve(String(i + 1), contact) ?? "",
    })),
  });
}





    // FOOTER
    const footer = blocks.find((c) => c.type === 'FOOTER');
    if (footer?.text) {
      components.push({
        type: 'footer',
        parameters: [{ type: 'text', text: this.cleanHTML(footer.text) }],
      });
    }

    // BUTTONS
    const btn = blocks.find((c) => c.type === 'BUTTONS');
    if (btn?.buttons?.length) {
      btn.buttons.forEach((b: any, idx: number) => {
        const type = b.type.toUpperCase();

        if (type === 'QUICK_REPLY')
          components.push({
            type: 'button',
            sub_type: 'quick_reply',
            index: String(idx),
            parameters: [{ type: 'payload', payload: b.text }],
          });

        if (type === 'URL')
          components.push({
            type: 'button',
            sub_type: 'url',
            index: String(idx),
            parameters: [{ type: 'text', text: b.url }],
          });

        if (type === 'PHONE_NUMBER')
          components.push({
            type: 'button',
            sub_type: 'VOICE_CALL',
            index: String(idx),
            parameters: [{ type: 'text', text: b.phone_number }],
          });
      });
    }

    return components;
  }

  private buildHeader(header: any, contact: any, template?: any) {
  if (!header) return null;

  if (header.format === 'TEXT') {
    const txt = this.cleanHTML(header.text || '');
    const placeholders = this.extract(txt);

    return {
      type: 'header',
      parameters: placeholders.map((i) => ({
        type: 'text',
        text: this.resolve(i, contact),
      })),
    };
  }

  // 🔥 USE TEMPLATE MEDIA ID FROM DB
  if (header.format === 'IMAGE' && template?.sendMediaId)
    return {
      type: 'header',
      parameters: [{ type: 'image', image: { id: template.sendMediaId } }],
    };

  if (header.format === 'VIDEO' && template?.sendMediaId)
    return {
      type: 'header',
      parameters: [{ type: 'video', video: { id: template.sendMediaId } }],
    };

  if (header.format === 'DOCUMENT' && template?.sendMediaId)
    return {
      type: 'header',
      parameters: [{ type: 'document', document: { id: template.sendMediaId } }],
    };

  return null;
}


  // =========================================================
  // TEMPLATE FALLBACK BUILDER (TEXT MESSAGE)
  // =========================================================
  private buildTemplateFallbackText(template: any, contact: any): string {
    const blocks = Array.isArray(template.components) ? template.components : [];

    const header = blocks.find((c) => c.type === 'HEADER');
    const body = blocks.find((c) => c.type === 'BODY');
    const footer = blocks.find((c) => c.type === 'FOOTER');

    const lines: string[] = [];

    if (header?.format === 'TEXT' && header.text) {
      lines.push(this.interpolateAndClean(header.text, contact));
    }

    if (body?.text) {
      lines.push(this.interpolateAndClean(body.text, contact));
    }

    if (footer?.text) {
      lines.push('', this.interpolateAndClean(footer.text, contact));
    }

    return lines.join('\n').trim();
  }

  private interpolateAndClean(rawHtml: string, contact: any): string {
    let text = this.cleanHTML(rawHtml);

    text = text
      .replace(/{{\s*1\s*}}/g, contact.firstName || '')
      .replace(/{{\s*2\s*}}/g, contact.lastName || '')
      .replace(/{{\s*3\s*}}/g, contact.city || '')
      .replace(/{{\s*4\s*}}/g, contact.country || '')
      .replace(/{{\s*5\s*}}/g, contact.phone || '');

    return text.replace(/\n{2,}/g, '\n').trim();
  }

  // =========================================================
  // HTML CLEANER
  // =========================================================
  private cleanHTML(text = ''): string {
    return text
      .replace(/<p[^>]*>/gi, '')
      .replace(/<\/p>/gi, '<br>')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/&nbsp;/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  private extract(text: string) {
    return [...text.matchAll(/{{\s*(\d+)\s*}}/g)].map((m) => m[1]);
  }

  private resolve(index: string, contact: any) {
    return (
      {
        '1': contact.firstName || '',
        '2': contact.lastName || '',
        '3': contact.city || '',
        '4': contact.country || '',
        '5': contact.phone || '',
      }[index] || ''
    );
  }

  // =========================================================
  // TENANT CONFIG
  // =========================================================
  private async getTenantConfig(
    tenantId: string,
  ): Promise<WhatsAppTenantConfig | null> {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (!tenant) return null;

    const accessToken = tenant.accessToken ? decrypt(tenant.accessToken) : null;
    if (!accessToken || !tenant.phoneNumberId) return null;

    return {
      id: tenant.id,
      phoneNumberId: tenant.phoneNumberId,
      accessToken,
    };
  }

  // =========================================================
  // PHONE NORMALIZER
  // =========================================================
  private normalizePhone(phone: string): string {
    let n = phone.replace(/\D/g, '');
    if (n.length === 10) return `91${n}`;
    if (n.length === 12 && n.startsWith('91')) return n;
    return n;
  }

  // =========================================================
  // HUMAN DELAY SIMULATOR
  // =========================================================
  private async simulateHumanDelay(type: 'text' | 'template') {
    const base = type === 'text' ? 300 : 600;
    const max = type === 'text' ? 900 : 1500;

    const delay = base + Math.floor(Math.random() * max);
    await new Promise((r) => setTimeout(r, delay));
  }

  // =========================================================
  // RETRY WITH BACKOFF
  // =========================================================
  private async callWithRetry<T>(
    fn: () => Promise<T>,
    context: string,
  ): Promise<T> {
    if (!this.enableRetry) return fn();

    const attempts = [0, 1000, 3000, 7000];
    let lastErr: any = null;

    for (let i = 0; i < attempts.length; i++) {
      if (i > 0) {
        await new Promise((r) => setTimeout(r, attempts[i]));
      }

      try {
        const resp = await fn();
        if (i > 0) {
          this.logger.log(`🔁 Retry success on attempt #${i + 1} for ${context}`);
        }
        return resp;
      } catch (err: any) {
        lastErr = err;

        const status = err?.response?.status;
        const code = err?.response?.data?.error?.code;
        const message =
          err?.response?.data?.error?.message || err?.message || 'Unknown';

        const transient =
          status >= 500 ||
          status === 429 ||
          code === 131000 ||
          code === 131021 ||
          /timeout|ECONNRESET|ETIMEDOUT/i.test(message);

        const last = i === attempts.length - 1;

        this.logger.warn(
          `⚠️ WA API error (attempt ${i + 1}/${attempts.length}) → status=${status} code=${code} msg=${message}`,
        );

        if (!transient || last) break;
      }
    }

    if (lastErr) {
      console.error('❌ WA API FINAL ERROR:', JSON.stringify(lastErr.response?.data || lastErr.message, null, 2));
    }

    throw lastErr;
  }

  // =========================================================
  // CONTACT REACHABILITY CHECK
  // =========================================================
  private async checkContactReachability(
    tenant: WhatsAppTenantConfig,
    phone: string,
  ): Promise<boolean> {
    const url = `${this.baseUrl}/${this.apiVersion}/${tenant.phoneNumberId}/contacts`;

    try {
      const res = await axios.post(
        url,
        {
          messaging_product: 'whatsapp',
          contacts: [{ input: phone }],
        },
        {
          headers: {
            Authorization: `Bearer ${tenant.accessToken}`,
            'Content-Type': 'application/json',
          },
        },
      );

      const status = res.data?.contacts?.[0]?.status;
      this.logger.log(`📡 Contact check ${phone} → ${status}`);

      return status === 'valid';
    } catch (err: any) {
      this.logger.warn(
        `⚠️ Reachability check failed for ${phone}: ${err?.response?.data?.error?.message || err.message
        }`,
      );
      return true;
    }
  }
}
