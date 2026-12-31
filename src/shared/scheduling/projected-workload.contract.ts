import type { EWeekDayIndex } from '../week-day-index.js';
import {
  ECalendarPlace,
  type ICalendarPerson,
  type TCalendarTreatment,
} from './calendar.contract.js';

export const workloadRooms = [
  ECalendarPlace.room1,
  ECalendarPlace.room2,
  ECalendarPlace.room3,
  ECalendarPlace.room4,
  ECalendarPlace.room5,
] as const;
export type TWorkloadRoom = (typeof workloadRooms)[number];

export const projectedWorkloadTimePattern = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

interface IProjectedWorkloadFields {
  weekday: EWeekDayIndex;
  title: string;
  startTime: string;
  endTime: string;
  treatment: TCalendarTreatment;
  place: TWorkloadRoom;
}

export interface IProjectedWorkloadRequest extends IProjectedWorkloadFields {
  description?: string;
  patientIds: string[];
  therapistId: string;
}

export interface IProjectedWorkloadSlot extends IProjectedWorkloadFields {
  id: string;
  description: string;
  patients: ICalendarPerson[];
  therapist: ICalendarPerson;
}

export interface IProjectedWorkloadOptions {
  patients: ICalendarPerson[];
  therapists: ICalendarPerson[];
}
