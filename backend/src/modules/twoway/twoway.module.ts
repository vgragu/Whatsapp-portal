import { Module } from '@nestjs/common';
import { TwowayService } from './twoway.service';
import { TwowayController } from './twoway.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { TwowayGateway } from './twoway.gateway';
import { JwtModule } from '@nestjs/jwt';

@Module({
  imports: [PrismaModule,JwtModule],
  controllers: [TwowayController],
  providers: [TwowayService, TwowayGateway], // ✅ Add TwowayGateway here
  exports: [TwowayGateway], // ✅ Now you can export it
})
export class TwowayModule {}
