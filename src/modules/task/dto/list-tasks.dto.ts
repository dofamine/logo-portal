import {
  IsDateString,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { EPriority, ETaskStatus } from '../../../generated/prisma/enums.js';

export class ListTasksDto {
  @IsEnum(ETaskStatus)
  status: ETaskStatus;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  assigneeId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  dateSort?: 'asc' | 'desc';

  @IsOptional()
  @IsIn(['asc', 'desc'])
  prioritySort?: 'asc' | 'desc';

  @IsOptional()
  @IsString()
  @MaxLength(100)
  afterId?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  afterDate?: string;

  @IsOptional()
  @IsEnum(EPriority)
  afterPriority?: EPriority;
}
