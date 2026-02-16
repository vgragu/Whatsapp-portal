// assign-agent.module.ts
import { Module } from '@nestjs/common';
import { AssignAgentService } from './assign-agent.service';
import { AssignAgentController } from './assign-agent.controller';
import { PrismaModule } from 'src/modules/prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AssignAgentController],
  providers: [AssignAgentService],
})
export class AssignAgentModule {}
