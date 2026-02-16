import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import axios from 'axios';
import FormData from 'form-data';
import { GetAccountDetails } from 'src/shared/services/getAccountDetails.service'

@Injectable()
export class MediaService {
  constructor(
    private readonly getAccountDetailsService: GetAccountDetails,
  ) { }
  async getDirectUrl(mediaId: string, tenantId: string) {
    try {
      const accountDetails = await this.getAccountDetailsService.getAccountDetails(tenantId);
      const PHONE_NUMBER_ID = accountDetails.phoneNumberId;
      const ACCESS_TOKEN = accountDetails.accessToken;
      const infoUrl = `https://graph.facebook.com/v18.0/${mediaId}?phone_number_id=${PHONE_NUMBER_ID}`;

      const response = await axios.get(infoUrl, {
        headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
      });

      return {
        url: response.data.url,
        mime_type: response.data.mime_type,
      };
    } catch (error) {
      throw new HttpException(
        { error: error.message },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async streamWhatsAppMedia(url: string, res: any, tenantId: string) {
    try {
      const accountDetails = await this.getAccountDetailsService.getAccountDetails(tenantId);
      const ACCESS_TOKEN = accountDetails.accessToken!;

      const metaResponse = await axios.get(url, {
        headers: { Authorization: `Bearer ${ACCESS_TOKEN}` },
        responseType: 'stream',
      });

      res.setHeader('Content-Type', metaResponse.headers['content-type']);
      if (metaResponse.headers['content-disposition']) {
        res.setHeader(
          'Content-Disposition',
          metaResponse.headers['content-disposition'],
        );
      }

      metaResponse.data.pipe(res);
    } catch (error) {
      throw new HttpException(
        { error: error.message },
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  async uploadToWhatsApp(file: Express.Multer.File, tenantId: string, label?: string,) {
    try {
      const accountDetails = await this.getAccountDetailsService.getAccountDetails(tenantId);
      const PHONE_NUMBER_ID = accountDetails.phoneNumberId;
      const ACCESS_TOKEN = accountDetails.accessToken;

      const formData = new FormData();

      formData.append('file', file.buffer, file.originalname);
      formData.append('type', file.mimetype);
      formData.append('messaging_product', 'whatsapp');

      const url = `https://graph.facebook.com/v18.0/${PHONE_NUMBER_ID}/media`;

      const response = await axios.post(url, formData, {
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          ...formData.getHeaders(),
        },
      });

      return {
        media_id: response.data.id,
        remoteUrl: null,
      };
    } catch (error) {
      throw new HttpException(
        { error: error.message },
        HttpStatus.BAD_REQUEST,
      );
    }
  }
}
