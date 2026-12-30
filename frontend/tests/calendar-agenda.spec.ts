import { describe, expect, it } from 'vitest';
import type { ICalendarBusyBlock } from '../../src/shared/scheduling/calendar.contract';
import {
  getAgendaDays,
  getAgendaRange,
} from '../src/app/pages/dashboard/components/calendar-agenda/calendar-agenda.model';

describe('Dashboard agenda', () => {
  const { start, end } = getAgendaRange(Date.parse('2027-01-05T23:15:00Z'));

  it('covers today and the next five days in the scheduling time zone', () => {
    expect(start.toISOString()).toBe('2027-01-05T23:00:00.000Z');
    expect(end.toISOString()).toBe('2027-01-11T23:00:00.000Z');
    expect(getAgendaDays(start, [])).toHaveLength(6);
  });

  it('includes spanning bookings on each affected day and excludes the next day', () => {
    const busy: ICalendarBusyBlock = {
      busy: true,
      start: '2027-01-05T22:30:00Z',
      end: '2027-01-07T04:30:00Z',
      allDay: false,
    };
    const afterRange: ICalendarBusyBlock = {
      busy: true,
      start: end.toISOString(),
      end: '2027-01-12T08:00:00Z',
      allDay: false,
    };

    expect(
      getAgendaDays(start, [afterRange, busy]).map((day) => day.events),
    ).toEqual([[busy], [busy], [], [], [], []]);
  });
});
