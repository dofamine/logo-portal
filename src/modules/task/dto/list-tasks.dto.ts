import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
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
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? [value] : value,
  )
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @MaxLength(100, { each: true })
  assigneeIds?: string[];

  @IsOptional()
  @IsIn(['all', 'private', 'public'])
  relatedTasks?: 'all' | 'private' | 'public';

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
