import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';
import {
  ICreatePatientPayload,
  IPatient,
  PatientModel,
  TUpdatePatientPayload,
} from '../../../shared/models/patient.model';

@Injectable()
export class PatientPersonalInfoService {
  constructor(private readonly http: HttpClient) {}

  async createPatient(payload: ICreatePatientPayload): Promise<PatientModel> {
    return await firstValueFrom(
      this.http
        .post<IPatient>('/api/patients', payload)
        .pipe(map((res) => new PatientModel(res))),
    );
  }

  async updatePatient(
    id: string,
    payload: TUpdatePatientPayload,
  ): Promise<PatientModel> {
    return await firstValueFrom(
      this.http
        .patch<IPatient>(`/api/patients/${encodeURIComponent(id)}`, payload)
        .pipe(map((res) => new PatientModel({ ...res, id }))),
    );
  }

  async getPatient(id: string): Promise<PatientModel> {
    return await firstValueFrom(
      this.http
        .get<IPatient>(`/api/patients/${encodeURIComponent(id)}`)
        .pipe(map((res) => new PatientModel({ ...res, id }))),
    );
  }
}
