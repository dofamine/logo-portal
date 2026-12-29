import type { CalendarOptions } from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import interactionPlugin from '@fullcalendar/angular/interaction';
import listPlugin from '@fullcalendar/angular/list';
import italianLocale from '@fullcalendar/angular/locales/it';
import pulsePlugin from '@fullcalendar/angular/themes/pulse';
import timeGridPlugin from '@fullcalendar/angular/timegrid';
import {
  calendarDefaultDurationMinutes,
  calendarTimeZone,
  calendarWeekStartsOn,
} from './calendar.constants';

const clock = {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
} as const;

export const compactCalendarViewButtons = {
  dayGridMonth: { text: 'M', label: 'calendar.monthView' },
  timeGridWeek: { text: 'W', label: 'calendar.weekView' },
  timeGridDay: { text: 'D', label: 'calendar.dayView' },
  listWeek: { text: 'L', label: 'calendar.listView' },
} as const;

const compactMonthTitle = { month: 'short', year: 'numeric' } as const;

export const compactCalendarViews = {
  dayGridMonth: { titleFormat: compactMonthTitle },
  timeGridWeek: { titleFormat: compactMonthTitle },
  timeGridDay: { titleFormat: { ...compactMonthTitle, day: 'numeric' } },
  listWeek: { titleFormat: compactMonthTitle },
} satisfies NonNullable<CalendarOptions['views']>;

export const upcomingCalendarOptions: CalendarOptions = {
  initialView: 'listWeek',
  views: { listWeek: { duration: { days: 7 }, dateAlignment: 'day' } },
  headerToolbar: false,
  height: 'auto',
  selectable: false,
  editable: false,
};

const calendarHeaderToolbar = {
  start: 'addEvent prev,today,next',
  center: 'title',
  end: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
};

export const calendarUserToolbar: CalendarOptions['headerToolbar'] = {
  ...calendarHeaderToolbar,
  end: calendarHeaderToolbar.end + ' calendarUser',
};

export const calendarOptions: CalendarOptions = {
  plugins: [
    pulsePlugin,
    dayGridPlugin,
    timeGridPlugin,
    listPlugin,
    interactionPlugin,
  ],
  locales: [italianLocale],
  toolbarElements: { addEvent: true, calendarUser: true },
  headerToolbar: calendarHeaderToolbar,
  toolbarTitleClass: 'calendar-range-title',
  height: '100%',
  firstDay: calendarWeekStartsOn,
  timeZone: calendarTimeZone,
  nowIndicator: true,
  dayMaxEvents: true,
  scrollTime: '07:00',
  scrollTimeReset: false,
  eventTimeFormat: clock,
  eventClass: 'calendar-layered-event',
  slotHeaderFormat: clock,
  selectable: true,
  editable: true,
  eventResizableFromStart: true,
  forceEventDuration: true,
  defaultTimedEventDuration: { minutes: calendarDefaultDurationMinutes },
  slotDuration: '00:30',
  snapDuration: '00:15',
  scopeClass: 'portal-calendar',
};
