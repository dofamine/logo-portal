import '@angular/compiler';
import type { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  PatientModel,
  PatientPreviewModel,
} from '../src/app/shared/models/patient.model';
import { PatientService } from '../src/app/pages/patients/services/patient.service';
import { PatientPersonalInfoService } from '../src/app/pages/patients/services/patient-personal-info.service';

const response = {
  name: ' Jane ',
  surname: ' Doe ',
  fiscalCode: ' ABC123 ',
  birthday: '2000-01-02T00:00:00.000Z',
  email: null,
  residentPlace: ' Milan ',
  residentAddress: ' Resident street ',
  livingAddress: ' Living street ',
  birthPlace: ' Rome ',
  phoneNumber: null,
  notes: null,
};

describe('patient API normalization', () => {
  it('returns personal info ready to reset a non-nullable form', async () => {
    const http = { get: vi.fn(() => of(response)) };
    const patient = await new PatientPersonalInfoService(
      http as unknown as HttpClient,
    ).getPatient('patient-1');
    expect(patient).toBeInstanceOf(PatientModel);
    expect(patient).toMatchObject({
      id: 'patient-1',
      name: 'Jane',
      surname: 'Doe',
      birthday: '2000-01-02',
      email: '',
      residentPlace: 'Milan',
      residentAddress: 'Resident street',
      livingAddress: 'Living street',
      birthPlace: 'Rome',
      phoneNumber: '',
      notes: '',
    });
    expect(response.name).toBe(' Jane ');
    expect(response.birthday).toBe('2000-01-02T00:00:00.000Z');
  });

  it('exposes the saved patient ID after creating personal info', async () => {
    const http = { post: vi.fn(() => of({ ...response, id: 'patient-1' })) };
    const service = new PatientPersonalInfoService(
      http as unknown as HttpClient,
    );
    const payload = {
      name: 'Jane',
      surname: 'Doe',
      fiscalCode: 'ABC123',
      birthday: '2000-01-02',
      email: null,
      residentPlace: 'Milan',
      residentAddress: 'Resident street',
      livingAddress: 'Living street',
      birthPlace: 'Rome',
      phoneNumber: null,
      notes: null,
    };

    const saved = await service.createPatient(payload);
    expect(http.post).toHaveBeenCalledWith('/api/patients', payload);
    expect(saved).toMatchObject({ id: 'patient-1', email: '' });
  });

  it('retains the route ID when the personal-info update response omits it', async () => {
    const http = {
      patch: vi.fn(() => of({ ...response, notes: ' Follow up ' })),
    };
    const service = new PatientPersonalInfoService(
      http as unknown as HttpClient,
    );

    const saved = await service.updatePatient('patient/1', {
      notes: ' Follow up ',
    });
    expect(http.patch).toHaveBeenCalledWith('/api/patients/patient%2F1', {
      notes: ' Follow up ',
    });
    expect(saved).toMatchObject({ id: 'patient/1', notes: 'Follow up' });
  });

  it('normalizes the full list while preserving school summaries', async () => {
    const school = { id: 'school-1', name: 'School' };
    const http = { get: vi.fn(() => of([{ ...response, school }])) };
    const patients = await new PatientService(
      http as unknown as HttpClient,
    ).getPatients();
    expect(http.get).toHaveBeenCalledWith('/api/patients');
    expect(patients[0]).toBeInstanceOf(PatientPreviewModel);
    expect(patients[0]).toMatchObject({
      name: 'Jane',
      birthday: '2000-01-02',
      email: '',
      school,
    });
  });
});
