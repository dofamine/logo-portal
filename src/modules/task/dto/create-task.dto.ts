import {
  IsBoolean,
  IsEnum,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { EPriority } from '../../../generated/prisma/enums.js';

export class CreateTaskDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(200)
  title: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsString()
  @MaxLength(20000)
  body?: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  assigneeId: string;

  @IsEnum(EPriority)
  priority: EPriority;

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isPrivate?: boolean;
}
