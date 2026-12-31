import { PartialType } from '@nestjs/mapped-types';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateBy,
} from 'class-validator';

function isSchoolYear(value: unknown): boolean {
  if (
    typeof value !== 'string' ||
    value.length !== 9 ||
    !/^\d{4}-\d{4}$/.test(value)
  )
    return false;
  const [startYear, endYear] = value.split('-').map(Number);
  return startYear > 0 && endYear === startYear + 1;
}

export class PatientClassDto {
  @IsString()
  @Matches(/\S/, { message: 'class must not be blank' })
  @MaxLength(200)
  class: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  section?: string | null;

  @ValidateBy({
    name: 'isSchoolYear',
    validator: {
      validate: isSchoolYear,
      defaultMessage: () =>
        'School year must contain two consecutive years in YYYY-YYYY format.',
    },
  })
  schoolYear: string;
}

export class UpdateClassDto extends PartialType(PatientClassDto, {
  skipNullProperties: false,
}) {}
