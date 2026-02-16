import { Status } from '@prisma/client';

export class InternalTemplateUpdateDto {
  status?: Status;

  // ✅ backend-only field
  sendMediaId?: string;
}
