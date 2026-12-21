import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EActivity } from '@prisma-shared/enums';
import { IPatientClass } from '../../../shared/models/patient.model';
import { optionalPatientRecord, patientResource } from './patient-resource';

export interface IPatientActivityInput {
  activity: EActivity;
  schoolId: string | null;
  profession: string | null;
  classInfo: IPatientClass | null;
}

export interface IPatientActivity extends IPatientActivityInput {
  id: string;
}

@Injectable()
export class PatientActivityService {
  constructor(private readonly http: HttpClient) {}

  get(id: string): Promise<IPatientActivity | null> {
    return optionalPatientRecord(
      firstValueFrom(
        this.http.get<IPatientActivity>(patientResource(id, 'activity')),
      ),
    );
  }

  create(
    id: string,
    payload: IPatientActivityInput,
  ): Promise<IPatientActivity> {
    return firstValueFrom(
      this.http.post<IPatientActivity>(
        patientResource(id, 'activity'),
        payload,
      ),
    );
  }

  update(
    id: string,
    payload: IPatientActivityInput,
  ): Promise<IPatientActivity> {
    return firstValueFrom(
      this.http.patch<IPatientActivity>(
        patientResource(id, 'activity'),
        payload,
      ),
    );
  }
}
