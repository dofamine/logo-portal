import { IsString, Matches, MaxLength, ValidateIf } from 'class-validator';
import { DATE_LIMITS } from '../../../shared/validation/calendar-date-range.js';
import { IsDateWithinPastYears } from '../../../shared/validation/is-date-within-past-years.js';

export class UpdateProfileDto {
  @IsString()
  @MaxLength(100)
  @Matches(/^\D*$/, { message: 'name must not contain digits' })
  name: string;

  @IsString()
  @MaxLength(100)
  @Matches(/^\D*$/, { message: 'surname must not contain digits' })
  surname: string;

  @IsString()
  phoneNumber: string;

  @IsString()
  whatsappNumber: string;

  @ValidateIf((_object, value) => value !== '')
  @IsDateWithinPastYears(DATE_LIMITS.birthday)
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'birthday must use the format YYYY-MM-DD',
  })
  birthday: string;

  @IsString()
  @MaxLength(150)
  profession: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  areasOfIntervention?: string;

  @IsString()
  @MaxLength(2000)
  aboutMe: string;
}
