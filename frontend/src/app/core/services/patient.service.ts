import type { EPatientStatus, ETreatment } from '@prisma-shared/enums';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom, map, type Observable } from 'rxjs';
import {
  IPatientPreview,
  PatientPreviewModel,
} from '../../shared/models/patient.model';

export type TPreferredPatient = Pick<
  IPatientPreview,
  'id' | 'name' | 'surname' | 'birthday'
> & { treatments: ETreatment[] };

export interface IPatientListQuery {
  search: string;
  statuses: EPatientStatus[];
  creatorIds: string[];
  sortField: string;
  sortOrder: 'asc' | 'desc';
}

export interface IPatientListPage {
  patients: IPatientPreview[];
  nextCursor: string | null;
  creators?: NonNullable<IPatientPreview['createdBy']>[];
}

export interface IActivePatientSummary {
  total: number;
  treatments: { treatment: ETreatment; count: number }[];
}

export type TPatientYearHistoryKind = 'active' | 'created' | 'deactivated';

export interface IPatientYear {
  year: number;
  total: number;
  treatments: Partial<Record<ETreatment, number>>;
}

@Injectable()
export class PatientService {
  constructor(private readonly http: HttpClient) {}

  getPatients(
    query: IPatientListQuery,
    cursor: string | null,
  ): Observable<IPatientListPage> {
    return this.http
      .get<IPatientListPage>('/api/patients', {
        params: { ...query, ...(cursor && { cursor }) },
      })
      .pipe(
        map((page) => ({
          ...page,
          patients: page.patients.map(
            (patient) => new PatientPreviewModel(patient),
          ),
        })),
      );
  }

  setPatientStatus(id: string, status: EPatientStatus): Promise<void> {
    return firstValueFrom(
      this.http.patch<void>(`/api/patients/${encodeURIComponent(id)}`, {
        status,
      }),
    );
  }

  getPreferredPatients(): Observable<TPreferredPatient[]> {
    return this.http.get<TPreferredPatient[]>('/api/patients/preferred');
  }

  getActivePatientSummary(): Observable<IActivePatientSummary> {
    return this.http.get<IActivePatientSummary>('/api/patients/active-summary');
  }

  getPatientYearHistory(
    kind: TPatientYearHistoryKind,
  ): Observable<IPatientYear[]> {
    return this.http.get<IPatientYear[]>(
      `/api/patients/statistics/${kind}-history`,
    );
  }

  setPatientPreference(id: string, preferred: boolean): Promise<void> {
    return firstValueFrom(
      this.http.patch<void>(
        `/api/patients/${encodeURIComponent(id)}/preference`,
        { preferred },
      ),
    );
  }

  deletePatient(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/patients/${encodeURIComponent(id)}`),
    );
  }
}
