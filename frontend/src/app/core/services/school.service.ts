import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ICreateSchool, ISchool } from '../../shared/models/school.model';

@Injectable({ providedIn: 'root' })
export class SchoolService {
  constructor(private readonly http: HttpClient) {}

  create(payload: ICreateSchool): Promise<ISchool> {
    return firstValueFrom(this.http.post<ISchool>('/api/schools', payload));
  }

  getSchools(search?: string): Promise<ISchool[]> {
    return firstValueFrom(
      this.http.get<ISchool[]>('/api/schools', {
        params: search ? { search } : undefined,
      }),
    );
  }

  update(id: string, payload: ICreateSchool): Promise<ISchool> {
    return firstValueFrom(
      this.http.put<ISchool>(`/api/schools/${encodeURIComponent(id)}`, payload),
    );
  }

  remove(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/schools/${encodeURIComponent(id)}`),
    );
  }
}
