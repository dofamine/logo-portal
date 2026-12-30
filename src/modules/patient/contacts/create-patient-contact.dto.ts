import { PartialType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { DATE_LIMITS } from '../../../shared/validation/calendar-date-range.js';
import { IsDateWithinPastYears } from '../../../shared/validation/is-date-within-past-years.js';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreatePatientContactDto {
  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name: string;

  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  surname: string;

  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  birthPlace: string;

  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  profession: string;

  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(150)
  relation: string;

  @IsDateWithinPastYears(DATE_LIMITS.birthday)
  birthday: string;

  @Transform(trim)
  @ValidateIf((_contact, value: unknown) => value !== undefined && value !== '')
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @Transform(trim)
  @Matches(/^\+?\d[\d\s()-]{5,29}$/)
  phoneNumber: string;

  @IsOptional()
  @Matches(/^\+?\d[\d\s()-]{5,29}$/)
  whatsappNumber?: string | null;

  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  residentPlace: string;

  @Transform(trim)
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  livingAddress: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(32)
  fiscalCode?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(5000)
  notes?: string | null;
}

export class UpdateContactDto extends PartialType(CreatePatientContactDto, {
  skipNullProperties: false,
}) {}
