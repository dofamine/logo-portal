import type { TWorkloadItem } from '@scheduling/calendar.contract';

export type { TWorkloadItem } from '@scheduling/calendar.contract';

export interface IWorkloadBooking {
  item: TWorkloadItem;
  start: number;
  end: number;
  lane: number;
  lanes: number;
}
