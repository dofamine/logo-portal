import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsString,
  ValidateIf,
} from 'class-validator';
import { ETreatment } from '../../../generated/prisma/enums.js';
import { EWeekDayIndex } from '../../../shared/week-day-index.js';

const weekDayIndexes = Object.values(EWeekDayIndex).filter(
  (value) => typeof value === 'number',
);

export class PatientTreatmentDto {
  @IsEnum(ETreatment)
  treatment: ETreatment;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsIn(weekDayIndexes, { each: true })
  frequency: EWeekDayIndex[];

  @ValidateIf((_, value) => value !== undefined)
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  therapistIds?: string[];
}
