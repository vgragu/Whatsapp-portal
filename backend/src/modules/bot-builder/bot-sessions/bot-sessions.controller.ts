import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { BotSessionsService } from './bot-sessions.service';
import { CreateBotSessionDto } from './dto/create-bot-session.dto';
import { UpdateBotSessionDto } from './dto/update-bot-session.dto';
import { ApiExcludeController } from '@nestjs/swagger';


@ApiExcludeController()
@Controller('bot-sessions')
export class BotSessionsController {
  constructor(private readonly botSessionsService: BotSessionsService) {}

  @Post('start')
  create(@Body() createBotSessionDto: CreateBotSessionDto) {
    return this.botSessionsService.getOrCreateSession(createBotSessionDto);
  }

  @Get()
  findAll() {
    return this.botSessionsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.botSessionsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() updateBotSessionDto: UpdateBotSessionDto,
  ) {
    return this.botSessionsService.update(id, updateBotSessionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.botSessionsService.remove(id);
  }
}
