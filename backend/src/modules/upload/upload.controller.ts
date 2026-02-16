import {
  Controller,
  Post,
  Body,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import path, { extname, join, normalize } from 'path';
import * as fs from 'fs/promises';
import axios from 'axios';
import * as mime from 'mime-types';
import { GetAccountDetails } from 'src/shared/services/getAccountDetails.service';

@Controller('uploads')
export class UploadController {
  constructor(
    private readonly getAccount: GetAccountDetails,
  ) {}
  
  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: join(process.cwd(), 'uploads'),
        filename: (req, file, cb) => {
          const uniqueName = `${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 9)}${extname(file.originalname)}`;
          cb(null, uniqueName);
        },
      }),
 fileFilter: (req, file, cb) => {
  let mimeType = file.mimetype?.toLowerCase();

  const ext = extname(file.originalname).toLowerCase();

  // ✅ FIX wrong browser MIME
  if (mimeType === "application/octet-stream") {
    if (ext === ".mp3") mimeType = "audio/mpeg";
    else if (ext === ".ogg") mimeType = "audio/ogg";
    else if (ext === ".mp4") mimeType = "video/mp4";
    else if (ext === ".jpg" || ext === ".jpeg") mimeType = "image/jpeg";
    else if (ext === ".png") mimeType = "image/png";
  }

  // ✅ normalize audio
  if (mimeType === "audio/mp3") mimeType = "audio/mpeg";
  if (mimeType === "application/mp4") mimeType = "video/mp4";

  (file as any).mimetype = mimeType;

  const allowed = [
    // images
    "image/jpeg",
    "image/png",

    // videos
    "video/mp4",
    "video/3gpp",

    // audio
    "audio/mpeg",
    "audio/ogg",
    "audio/opus",

    // docs
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "text/plain",
    "text/csv",
    "application/zip",
  ];

  if (!allowed.includes(mimeType)) {
    return cb(
      new BadRequestException(
        `Invalid file type: ${mimeType || "unknown"}`
      ),
      false
    );
  }

  cb(null, true);
},

      limits: { fileSize: 16 * 1024 * 1024 },
    }),
  )
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file uploaded');

    const filePath = normalize(join(process.cwd(), 'uploads', file.filename));

    // ⭐ FIX INCORRECT MIME FOR WHATSAPP
    let mimeType = file.mimetype.toLowerCase();
    if (mimeType === 'application/mp4') mimeType = 'video/mp4';
    if (mimeType === 'application/octet-stream') mimeType = 'video/mp4';

    try {
      await fs.access(filePath);

      return {
        file: {
          serverUrl: `/uploads/${file.filename}`, // frontend concatenates PUBLIC_BASE_URL
          originalName: file.originalname,
          size: file.size,
          mimetype: mimeType, // fixed
          filename: file.originalname,
        },
      };
    } catch (err) {
      throw new BadRequestException(
        `Failed to save file on server: ${err.message}`,
      );
    }
  }

@Post('whatsapp-media')
async uploadWhatsappMedia(
  @Body()
  body: {
    businessId: string;
    filePath: string;
    mimeType: string;
  },
) {
  const { businessId, filePath, mimeType } = body;

  if (!businessId || !filePath) {
    throw new BadRequestException('businessId and filePath are required');
  }

  // ✅ 1️⃣ Get tenant account dynamically
  const account = await this.getAccount.getAccountDetails(businessId);

  if (!account) {
    throw new BadRequestException('WhatsApp account not found');
  }

  const PHONE_NUMBER_ID = account.phoneNumberId;
  const ACCESS_TOKEN = account.accessToken;

  // ✅ 2️⃣ Resolve absolute file path
  const absolutePath = join(process.cwd(), filePath.replace(/^\/+/, ''));

  // ✅ 3️⃣ Upload to WhatsApp
  const form = new (require('form-data'))();

  const type =
  mimeType.startsWith('image') ? 'image' :
  mimeType.startsWith('video') ? 'video' :
  mimeType.startsWith('audio') ? 'audio' :
  'document';


  form.append('messaging_product', 'whatsapp');
  form.append('type', type);
  form.append('file', require('fs').createReadStream(absolutePath));

  try {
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

    return {
      mediaId: resp.data.id, // ✅ wamid
      phoneNumberId: PHONE_NUMBER_ID,
      businessId,
    };
  } catch (err: any) {
    console.error(
      '❌ WhatsApp media upload failed:',
      err.response?.data || err.message,
    );

    throw new BadRequestException(
      err.response?.data?.error?.message ||
        'WhatsApp media upload failed',
    );
  }
}



  @Post('template')
  async submitTemplate(@Body() body: any) {
    const { name, language, category, components = [], values = {} } = body;

    if (!name || !language || !category) {
      throw new BadRequestException(
        'Missing required fields: name, language, category',
      );
    }

    const whatsappComponents: any[] = [];
    const uploadedMediaCache: Record<string, string> = {}; // Cache media handles

    for (const comp of components) {
      switch (comp.type) {
        // -------------------
        // HEADER
        // -------------------
        case 'HEADER':
          if (comp.format === 'TEXT') {
            const phMatches = (comp.text?.match(/\{\{(\d+)\}\}/g) || []).map(
              (ph: string) => ph.replace(/[{}]/g, ''),
            );

            const exampleValues =
              phMatches.length > 0
                ? phMatches.map((ph: string) => values[ph] || comp.text)
                : undefined;

            whatsappComponents.push({
              type: 'HEADER',
              format: 'TEXT',
              text: comp.text || 'Header',
              example: exampleValues
                ? { header_text: comp.example.header_text }
                : undefined,
            });
          } else if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(comp.format)) {
            const mediaPath = comp.example?.header_handle?.[0];
            if (!mediaPath) {
              throw new BadRequestException(
                'Missing media path in header_handle',
              );
            }

            const resolvedPath = path.resolve(mediaPath);
            let mediaHandle = uploadedMediaCache[resolvedPath];

            if (!mediaHandle) {
              try {
                await fs.access(resolvedPath);
              } catch {
                throw new BadRequestException(
                  `File not found: ${resolvedPath}`,
                );
              }

              const fileBuffer = await fs.readFile(resolvedPath);
              const fileStats = await fs.stat(resolvedPath);
              const fileLength = fileStats.size;
              let fileType =
                mime.lookup(resolvedPath) || 'application/octet-stream';
              const fileName = path.basename(resolvedPath);

              if (fileType === 'application/mp4') fileType = 'video/mp4';
              // if (fileType === 'application/mov') fileType = 'video/quicktime';
              // if (fileType === 'application/mpeg') fileType = 'video/mpeg';
              // if (fileType === 'application/ogg') fileType = 'video/ogg';

              console.log(
                `Uploading ${fileName} (${fileType}, ${fileLength} bytes)`,
              );

              // 1️⃣ Start upload session
              const uploadResponse = await axios.post(
                `https://graph.facebook.com/v23.0/1993704728113442/uploads`,
                {
                  file_length: fileLength,
                  file_type: fileType,
                  file_name: fileName,
                },
                {
                  headers: {
                    Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
                    'Content-Type': 'application/json',
                  },
                },
              );

              const uploadSession = uploadResponse.data.id;

              console.log(fileType);
              console.log(uploadSession);
              console.log(fileName);

              //throw new BadRequestException('Execution stopped intentionally');

              // 2️⃣ Upload the binary file
              const mediaResponse = await axios.post(
                `https://graph.facebook.com/v23.0/${uploadSession}`,
                fileBuffer,
                {
                  headers: {
                    Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
                    'Content-Type': 'application/octet-stream',
                  },
                },
              );
              mediaHandle = mediaResponse.data.h;
              uploadedMediaCache[resolvedPath] = mediaHandle;

              console.log(
                '✅ Media uploaded successfully. Handle:',
                mediaHandle,
              );
            } else {
              console.log(
                `✅ Media already uploaded. Using cached handle: ${mediaHandle}`,
              );
            }
            whatsappComponents.push({
              type: 'HEADER',
              format: comp.format,
              example: { header_handle: [mediaHandle] },
            });
          } else {
            throw new BadRequestException(
              `Unsupported HEADER format: ${comp.format}`,
            );
          }
          break;
        case 'BODY':
          //           const bodyMatches = (comp.text?.match(/\{\{(\d+)\}\}/g) || []).map(
          //   (ph) => ph.replace(/[{}]/g, '')
          // );

          // const bodyExample = bodyMatches.map(
          //   (ph) => values[ph] || `example${ph}` // fallback if missing
          // );
          whatsappComponents.push({
            type: 'BODY',
            text: comp.text || 'Body',
            example: { body_text: [comp.example.body_text] },
          });
          break;

        // -------------------
        // FOOTER
        // -------------------
        case 'FOOTER':
          const footerMatches = (comp.text?.match(/\{\{(\d+)\}\}/g) || []).map(
            (ph: string) => ph.replace(/[{}]/g, ''),
          );
          const footerExample = footerMatches.map(
            (ph: string) => values[ph] || comp.text || 'Footer',
          );

          whatsappComponents.push({
            type: 'FOOTER',
            text: comp.text || 'Footer',
            example:
              footerExample.length > 0
                ? { footer_text: footerExample }
                : undefined,
          });
          break;

        // -------------------
        // BUTTONS
        // -------------------
        case 'BUTTONS':
          if (Array.isArray(comp.buttons)) {
            whatsappComponents.push({
              type: 'BUTTONS',
              buttons: comp.buttons.map((b: any) => ({
                type: b.type,
                text: b.label || b.text || 'Button',
                url: b.type === 'URL' ? b.url : undefined,
                phone_number:
                  b.type === 'PHONE_NUMBER'
                    ? b.phone_number || b.phone
                    : undefined,
              })),
            });
          }
          break;
      }
    }

    // -------------------
    // Submit template
    // -------------------
    const payload = {
      name,
      language,
      category,
      messaging_product: 'whatsapp',
      components: whatsappComponents,
    };
    console.log('start payload');
    console.log(JSON.stringify(payload, null, 2));
    //throw new BadRequestException('Execution stopped intentionally');

    try {
      const response = await axios.post(
        'https://graph.facebook.com/v23.0/1521276542231068/message_templates',
        payload,
        {
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
        },
      );
      console.log('Template submission successful');
      return { whatsapp: response.data };
    } catch (err: any) {
      console.error(
        'Template submission failed:',
        err.response?.data || err.message,
      );
      throw new BadRequestException(
        err.response?.data?.error ||
          `Template submission failed: ${err.message}`,
      );
    }
  }
}
