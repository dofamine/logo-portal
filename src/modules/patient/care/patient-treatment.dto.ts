import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsInt,
  Max,
  Min,
} from 'class-validator';
import { ETreatment } from '../../../generated/prisma/enums.js';

export class PatientTreatmentDto {
  @IsArray()
  @ArrayMaxSize(5)
  @ArrayUnique()
  @IsEnum(ETreatment, { each: true })
  treatments: ETreatment[];

  @IsInt()
  @Min(0)
  @Max(20)
  timesPerMonth: number;
}
