import { IsEnum } from 'class-validator';
import { ETaskStatus } from '../../../generated/prisma/enums.js';

export class UpdateTaskStatusDto {
  @IsEnum(ETaskStatus)
  status: ETaskStatus;
}
