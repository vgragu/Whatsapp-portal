import { Controller, Post, Req, Res } from '@nestjs/common';
import { BroadcastService } from './broadcast.service';

@Controller('webhook')
export class BroadcastWebhookController {
  constructor(private readonly broadcastService: BroadcastService) {}

  @Post()
  async handleWebhook(@Req() req, @Res() res) {
    try {
      await this.broadcastService.handleWebhook(req.body);
      return res.status(200).send('EVENT_RECEIVED');
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }
}
