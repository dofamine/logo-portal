import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class ListPatientNotesDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  sort?: 'asc' | 'desc';

  @ValidateIf(
    (query) => query.beforeDate !== undefined || query.beforeId !== undefined,
  )
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  beforeDate?: string;

  @ValidateIf(
    (query) => query.beforeDate !== undefined || query.beforeId !== undefined,
  )
  @IsString()
  @Matches(/^[a-z0-9]+$/)
  @MaxLength(64)
  beforeId?: string;
}
