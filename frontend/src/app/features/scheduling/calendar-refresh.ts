import { filter, fromEvent, interval, merge, type Observable } from 'rxjs';
import { calendarRefreshIntervalMs } from './calendar.constants';

export function getVisibleCalendarRefreshes(
  document: Document,
): Observable<number | Event> {
  return merge(
    interval(calendarRefreshIntervalMs),
    fromEvent(document, 'visibilitychange'),
  ).pipe(filter(() => document.visibilityState === 'visible'));
}
