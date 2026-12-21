import type { EPatientStatus } from '@prisma-shared/enums';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  IPatientPreview,
  PatientPreviewModel,
} from '../../../shared/models/patient.model';

@Injectable()
export class PatientService {
  constructor(private readonly http: HttpClient) {}

  async getPatients(): Promise<PatientPreviewModel[]> {
    const patients = await firstValueFrom(
      this.http.get<IPatientPreview[]>('/api/patients'),
    );
    return patients.map((patient) => new PatientPreviewModel(patient));
  }

  setPatientStatus(id: string, status: EPatientStatus): Promise<void> {
    return firstValueFrom(
      this.http.patch<void>(`/api/patients/${encodeURIComponent(id)}`, {
        status,
      }),
    );
  }

  deletePatient(id: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(`/api/patients/${encodeURIComponent(id)}`),
    );
  }
}
