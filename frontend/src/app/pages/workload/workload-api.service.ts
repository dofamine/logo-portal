import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import type { TWorkloadItem } from './workload.model';

@Injectable()
export class WorkloadApiService {
  constructor(private readonly http: HttpClient) {}

  getWorkloadOccurrences(start: Date, end: Date): Observable<TWorkloadItem[]> {
    return this.http.get<TWorkloadItem[]>('/api/calendar/workload', {
      params: { start: start.toISOString(), end: end.toISOString() },
    });
  }
}
