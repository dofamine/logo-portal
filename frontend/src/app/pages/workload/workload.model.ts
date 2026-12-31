import type {
  ICalendarTiming,
  TWorkloadItem,
} from '@scheduling/calendar.contract';
import type {
  IProjectedWorkloadSlot,
  TWorkloadRoom,
} from '@scheduling/projected-workload.contract';

export type { TWorkloadItem } from '@scheduling/calendar.contract';

export interface IProjectedWorkloadItem extends ICalendarTiming {
  place: TWorkloadRoom;
  slot: IProjectedWorkloadSlot;
}

export type TWorkloadGridItem = TWorkloadItem | IProjectedWorkloadItem;

export interface IWorkloadBooking<T extends TWorkloadGridItem> {
  item: T;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}
