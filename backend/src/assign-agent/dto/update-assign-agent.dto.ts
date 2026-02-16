import { PartialType } from '@nestjs/mapped-types';
import { CreateAssignAgentDto } from './create-assign-agent.dto';

export class UpdateAssignAgentDto extends PartialType(CreateAssignAgentDto) {}