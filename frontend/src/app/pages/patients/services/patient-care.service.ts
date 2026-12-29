import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { EWeekDayIndex } from '@shared/week-day-index';
import type { ETreatment } from '@prisma-shared/enums';
import { optionalPatientRecord, patientResource } from './patient-resource';

export interface ITreatmentInput {
  treatment: ETreatment;
  frequency: EWeekDayIndex[];
  therapistIds: string[];
}

export interface ITreatmentRecord extends ITreatmentInput {
  id: string;
}

export interface ITherapistOption {
  id: string;
  label: string;
  disabled: boolean;
}

export interface IPatientCareInput {
  diagnosis: string | null;
  diagnosisDate: string | null;
  notes: string | null;
  treatments?: ITreatmentInput[] | null;
}

export interface IPatientCare extends Omit<IPatientCareInput, 'treatments'> {
  id: string;
  treatments: ITreatmentRecord[];
}

@Injectable()
export class PatientCareService {
  constructor(private readonly http: HttpClient) {}

  get(id: string): Promise<IPatientCare | null> {
    return optionalPatientRecord(
      firstValueFrom(this.http.get<IPatientCare>(patientResource(id, 'care'))),
    );
  }

  async getTherapists(id: string): Promise<ITherapistOption[]> {
    const therapists = await firstValueFrom(
      this.http.get<
        {
          id: string;
          name: string;
          surname: string;
          email: string;
          deactivatedAt: string | null;
        }[]
      >(patientResource(id, 'care') + '/therapists'),
    );
    return therapists.map(({ id, name, surname, email, deactivatedAt }) => ({
      id,
      label: [name.trim(), surname.trim()].filter(Boolean).join(' ') || email,
      disabled: deactivatedAt != null,
    }));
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
