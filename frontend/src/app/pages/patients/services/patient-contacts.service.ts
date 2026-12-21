import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ICreateContact,
  IPatientContact,
} from '../../../shared/models/contact.model';
import { patientResource } from './patient-resource';

@Injectable()
export class PatientContactsService {
  constructor(private readonly http: HttpClient) {}

  get(id: string): Promise<IPatientContact[]> {
    return firstValueFrom(
      this.http.get<IPatientContact[]>(patientResource(id, 'contacts')),
    );
  }

  create(id: string, payload: ICreateContact): Promise<IPatientContact[]> {
    return firstValueFrom(
      this.http.post<IPatientContact[]>(
        patientResource(id, 'contacts'),
        payload,
      ),
    );
  }

  updateContact(
    id: string,
    contactId: string,
    payload: ICreateContact,
  ): Promise<IPatientContact> {
    return firstValueFrom(
      this.http.patch<IPatientContact>(
        `${patientResource(id, 'contacts')}/${encodeURIComponent(contactId)}`,
        payload,
      ),
    );
  }

  remove(id: string, contactId: string): Promise<IPatientContact[]> {
    return firstValueFrom(
      this.http.delete<IPatientContact[]>(
        `${patientResource(id, 'contacts')}/${encodeURIComponent(contactId)}`,
      ),
    );
  }
}
