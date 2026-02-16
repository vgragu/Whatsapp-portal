import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global() // makes it available everywhere without re-import@Global() // makes PrismaService available in all modules automatically
@Module({
  providers: [PrismaService],
  exports: [PrismaService], // important for DI
})
export class PrismaModule {}
