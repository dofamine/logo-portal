import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import type {
  IProjectedWorkloadOptions,
  IProjectedWorkloadRequest,
  IProjectedWorkloadSlot,
} from '@scheduling/projected-workload.contract';
import type { EWeekDayIndex } from '@shared/week-day-index';
import { firstValueFrom, type Observable } from 'rxjs';

const projectedWorkloadUrl = '/api/projected-workload';

@Injectable()
export class ProjectedWorkloadApiService {
  constructor(private readonly http: HttpClient) {}

  getSlots(weekday: EWeekDayIndex): Observable<IProjectedWorkloadSlot[]> {
    return this.http.get<IProjectedWorkloadSlot[]>(projectedWorkloadUrl, {
      params: { weekday },
    });
  }

  getOptions(): Promise<IProjectedWorkloadOptions> {
    return firstValueFrom(
      this.http.get<IProjectedWorkloadOptions>(
        projectedWorkloadUrl + '/options',
      ),
    );
  }

  createSlot(request: IProjectedWorkloadRequest): Promise<void> {
    return firstValueFrom(this.http.post<void>(projectedWorkloadUrl, request));
  }

  updateSlot(id: string, request: IProjectedWorkloadRequest): Promise<void> {
    const url = projectedWorkloadUrl + '/' + encodeURIComponent(id);
    return firstValueFrom(this.http.put<void>(url, request));
  }
}
