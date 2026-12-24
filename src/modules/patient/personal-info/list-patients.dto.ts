import { Transform } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { EPatientStatus } from '../../../generated/prisma/enums.js';

const patientSortFields = [
  'displayName',
  'status',
  'ageInMonths',
  'birthday',
  'createdAt',
] as const;

function toQueryArray(value: unknown): unknown {
  return typeof value === 'string' ? [value] : value;
}

export class ListPatientsDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @Transform(({ value }) => toQueryArray(value))
  @IsArray()
  @IsEnum(EPatientStatus, { each: true })
  statuses?: EPatientStatus[];

  @IsOptional()
  @Transform(({ value }) => toQueryArray(value))
  @IsArray()
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @MaxLength(100, { each: true })
  creatorIds?: string[];

  @IsOptional()
  @IsIn(patientSortFields)
  sortField?: (typeof patientSortFields)[number];

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc';

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  cursor?: string;
}
