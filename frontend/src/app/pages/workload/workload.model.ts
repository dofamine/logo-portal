import type { ECalendarPlace } from '@prisma-shared/enums';
import type { TCalendarItem } from '../calendar/calendar.model';

export type TWorkloadItem = TCalendarItem & { place: ECalendarPlace };

export interface IWorkloadBooking {
  item: TWorkloadItem;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}
