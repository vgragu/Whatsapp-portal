import { Module } from '@nestjs/common';
import { OpportunityService } from './opportunity.service';
import { OpportunityController } from './opportunity.controller';
import { PrismaModule } from 'src/modules/prisma/prisma.module';
import { JwtModule } from '@nestjs/jwt';

@Module({
    imports: [
        PrismaModule,
        JwtModule.register({
            secret: process.env.PORTAL_JWT_SECRET,
        }),
    ],
    controllers: [OpportunityController],
    providers: [OpportunityService],
    exports: [OpportunityService],
})
export class OpportunityModule { }
