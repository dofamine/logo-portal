import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  ECalendarEventType,
  ECalendarPlace,
  ECalendarReminderOffset,
  ECalendarRepeat,
  type ICalendarRange,
  type ICalendarTiming,
  type TCalendarEventRequest,
  type TCalendarRepeat,
} from '../../../shared/scheduling/calendar.contract.js';
import { ETreatment } from '../../../generated/prisma/enums.js';
import {
  CALENDAR_DESCRIPTION_MAX_LENGTH,
  CALENDAR_MAX_OCCURRENCE_INDEX,
  CALENDAR_PARTICIPANT_ID_MAX_LENGTH,
  CALENDAR_TITLE_MAX_LENGTH,
} from '../calendar.constants.js';

const offsetPattern = /T.*(?:Z|[+-]\d{2}:\d{2})$/;

export class CalendarRangeDto implements ICalendarRange {
  @IsISO8601({ strict: true })
  @Matches(offsetPattern)
  start: string;

  @IsISO8601({ strict: true })
  @Matches(offsetPattern)
  end: string;
}

export class CalendarEventsQueryDto extends CalendarRangeDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(CALENDAR_PARTICIPANT_ID_MAX_LENGTH)
  patientId?: string;
}

export class CalendarTimingDto
  extends CalendarRangeDto
  implements ICalendarTiming
{
  @IsBoolean()
  allDay = false;
}

export class CalendarEventDto
  extends CalendarTimingDto
  implements TCalendarEventRequest
{
  @IsString()
  @Matches(/\S/)
  @MaxLength(CALENDAR_TITLE_MAX_LENGTH)
  title: string;

  @IsString()
  @MaxLength(CALENDAR_DESCRIPTION_MAX_LENGTH)
  description = '';

  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isPrivate?: boolean;

  @IsEnum(ECalendarEventType)
  eventType: ECalendarEventType = ECalendarEventType.meeting;

  @IsOptional()
  @IsEnum(ETreatment)
  treatment: ETreatment | null = null;

  @IsOptional()
  @IsEnum(ECalendarPlace)
  place?: ECalendarPlace | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(ECalendarReminderOffset, { each: true })
  reminderOffsets?: ECalendarReminderOffset[];

  @IsEnum(ECalendarRepeat)
  repeat: TCalendarRepeat = ECalendarRepeat.none;

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @MaxLength(CALENDAR_PARTICIPANT_ID_MAX_LENGTH, { each: true })
  patientIds: string[] = [];

  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/\S/, { each: true })
  @MaxLength(CALENDAR_PARTICIPANT_ID_MAX_LENGTH, { each: true })
  guestIds: string[] = [];
}

export class CalendarScopeDto {
  @IsIn(['occurrence', 'series'])
  scope: 'occurrence' | 'series';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(CALENDAR_MAX_OCCURRENCE_INDEX)
  index?: number;
}

export class CalendarResponseDto {
  @IsIn(['confirmed', 'declined'])
  status: 'confirmed' | 'declined';
}
