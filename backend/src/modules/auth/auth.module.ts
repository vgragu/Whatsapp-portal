import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaService } from 'src/modules/prisma/prisma.service';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { SalesforceModule } from '../salesforce/salesforce.module';
import { OpportunityModule } from '../opportunity/opportunity.module';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.PORTAL_JWT_SECRET,
    }),
    SalesforceModule,
    OpportunityModule,
  ],
  controllers: [AuthController],
  providers: [PrismaService, AuthService],
  exports: [JwtModule, AuthService],
})
export class AuthModule { }
