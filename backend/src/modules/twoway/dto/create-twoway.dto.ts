import { IsString, IsOptional, IsEnum } from "class-validator";
import { MessageDirection } from "@prisma/client";

export class CreateTwowayDto {
  @IsString()
  customerId: string;

  @IsOptional()
  @IsString()
  customerName?: string;

  @IsString()
  phoneNumber: string;      // 🔥 REQUIRED FOR CONVERSATION

  @IsOptional()
  @IsString()
  businessId?: string;      // 🔥 OPTIONAL BUT MUST EXIST

  @IsString()
  content: string;

  @IsEnum(MessageDirection)
  direction: MessageDirection;

  @IsOptional()
  @IsString()
  agentId?: string;
}
