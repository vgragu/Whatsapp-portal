import {
  Controller,
  Get,
  Query,
  Res,
  Post,
  UseInterceptors,
  UploadedFile,
  Body,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { MediaService } from './media.service';
import { ApiExcludeController } from '@nestjs/swagger';
import { PortalAuthGuard } from 'src/modules/auth/portal-auth.guard';

@ApiExcludeController()
@UseGuards(PortalAuthGuard)
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) { }

  @Get('proxy')
  async proxyMedia(@Query('url') url: string, @Res() res: Response, @Query('tenantId') tenantID: string) {
    return this.mediaService.streamWhatsAppMedia(url, res, tenantID);
  }

  @Get('meta-url')
  async getMetaUrl(@Query('media_id') mediaId: string, @Query('tenantId') tenantID: string) {
    return this.mediaService.getDirectUrl(mediaId, tenantID);
  }

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @Body('label') label: string,
    @Query('tenantId') tenantID: string,
  ) {
    return this.mediaService.uploadToWhatsApp(file, tenantID, label);
  }
}
