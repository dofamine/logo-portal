import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ETreatment } from '@prisma-shared/enums';
import { optionalPatientRecord, patientResource } from './patient-resource';

export interface ITreatmentInput {
  treatments: ETreatment[];
  timesPerMonth: number;
}

export interface IPatientCareInput {
  diagnosis: string | null;
  diagnosisDate: string | null;
  notes: string | null;
  treatments?: ITreatmentInput[] | null;
}

export interface IPatientCare extends Omit<IPatientCareInput, 'treatments'> {
  id: string;
  treatments: (ITreatmentInput & { id: string })[];
}

@Injectable()
export class PatientCareService {
  constructor(private readonly http: HttpClient) {}

  get(id: string): Promise<IPatientCare | null> {
    return optionalPatientRecord(
      firstValueFrom(this.http.get<IPatientCare>(patientResource(id, 'care'))),
    );
  }

  create(id: string, payload: IPatientCareInput): Promise<IPatientCare> {
    return firstValueFrom(
      this.http.post<IPatientCare>(patientResource(id, 'care'), payload),
    );
  }

  update(id: string, payload: IPatientCareInput): Promise<IPatientCare> {
    return firstValueFrom(
      this.http.patch<IPatientCare>(patientResource(id, 'care'), payload),
    );
  }
}
