import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { ETreatment } from '../../../generated/prisma/enums.js';
import { EWeekDayIndex } from '../../../shared/week-day-index.js';
import {
  CALENDAR_DESCRIPTION_MAX_LENGTH,
  CALENDAR_TITLE_MAX_LENGTH,
} from '../../../shared/scheduling/calendar-policy.js';
import {
  type IProjectedWorkloadRequest,
  projectedWorkloadTimePattern,
  type TWorkloadRoom,
  workloadRooms,
} from '../../../shared/scheduling/projected-workload.contract.js';

export class ProjectedWorkloadDayDto {
  @Transform(({ value }) =>
    typeof value === 'string' && /^[1-7]$/.test(value) ? Number(value) : value,
  )
  @IsInt()
  @Min(EWeekDayIndex.monday)
  @Max(EWeekDayIndex.sunday)
  weekday!: EWeekDayIndex;
}

export class ProjectedWorkloadDto
  extends ProjectedWorkloadDayDto
  implements IProjectedWorkloadRequest
{
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(CALENDAR_TITLE_MAX_LENGTH)
  title!: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((_request, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(CALENDAR_DESCRIPTION_MAX_LENGTH)
  description?: string;

  @Matches(projectedWorkloadTimePattern)
  startTime!: string;

  @Matches(projectedWorkloadTimePattern)
  endTime!: string;

  @IsEnum(ETreatment)
  treatment!: ETreatment;

  @IsIn(workloadRooms)
  place!: TWorkloadRoom;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  patientIds!: string[];

  @IsString()
  @IsNotEmpty()
  therapistId!: string;
}
