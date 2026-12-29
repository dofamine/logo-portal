import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type {
  ICalendarEventForm,
  ICalendarOccurrence,
  ICalendarOptions,
  ICalendarPerson,
  ICalendarTiming,
  TCalendarResponse,
  TCalendarScope,
} from '../calendar.model';

const calendarUrl = '/api/calendar';
const eventsUrl = calendarUrl + '/events';

@Injectable()
export class CalendarApiService {
  constructor(private readonly http: HttpClient) {}

  getOccurrences(
    start: Date,
    end: Date,
    patientId?: string,
  ): Promise<ICalendarOccurrence[]> {
    const params = {
      start: start.toISOString(),
      end: end.toISOString(),
      ...(patientId && { patientId }),
    };
    return firstValueFrom(
      this.http.get<ICalendarOccurrence[]>(eventsUrl, { params }),
    );
  }

  getOptions(): Promise<ICalendarOptions> {
    return firstValueFrom(
      this.http.get<ICalendarOptions>(calendarUrl + '/options'),
    );
  }

  getCalendarUsers(): Promise<ICalendarPerson[]> {
    return firstValueFrom(
      this.http.get<ICalendarPerson[]>(calendarUrl + '/users'),
    );
  }

  getUserOccurrences(
    userId: string,
    start: Date,
    end: Date,
  ): Promise<ICalendarOccurrence[]> {
    const url =
      calendarUrl + '/users/' + encodeURIComponent(userId) + '/events';
    const params = { start: start.toISOString(), end: end.toISOString() };
    return firstValueFrom(
      this.http.get<ICalendarOccurrence[]>(url, { params }),
    );
  }

  getSeries(event: ICalendarOccurrence): Promise<ICalendarOccurrence> {
    return firstValueFrom(
      this.http.get<ICalendarOccurrence>(this.getSeriesUrl(event)),
    );
  }

  createEvent(payload: ICalendarEventForm): Promise<void> {
    return firstValueFrom(this.http.post<void>(eventsUrl, payload));
  }

  updateEvent(
    event: ICalendarOccurrence,
    scope: TCalendarScope,
    payload: ICalendarEventForm,
  ): Promise<void> {
    const params = this.getScopeParams(event, scope);
    return firstValueFrom(
      this.http.put<void>(this.getSeriesUrl(event), payload, { params }),
    );
  }

  updateTiming(
    event: ICalendarOccurrence,
    scope: TCalendarScope,
    timing: ICalendarTiming,
  ): Promise<void> {
    const params = { scope, index: event.index };
    return firstValueFrom(
      this.http.patch<void>(this.getSeriesUrl(event) + '/timing', timing, {
        params,
      }),
    );
  }

  updateGuestResponse(
    event: ICalendarOccurrence,
    status: Exclude<TCalendarResponse, 'pending'>,
  ): Promise<void> {
    const url = eventsUrl + '/' + encodeURIComponent(event.id) + '/response';
    return firstValueFrom(this.http.patch<void>(url, { status }));
  }

  deleteEvent(
    event: ICalendarOccurrence,
    scope: TCalendarScope,
  ): Promise<void> {
    const params = this.getScopeParams(event, scope);
    return firstValueFrom(
      this.http.delete<void>(this.getSeriesUrl(event), { params }),
    );
  }

  private getSeriesUrl(event: ICalendarOccurrence): string {
    return eventsUrl + '/' + encodeURIComponent(event.seriesId ?? event.id);
  }

  private getScopeParams(
    event: ICalendarOccurrence,
    scope: TCalendarScope,
  ): { scope: TCalendarScope; index?: number } {
    return scope === 'occurrence' ? { scope, index: event.index } : { scope };
  }
}
