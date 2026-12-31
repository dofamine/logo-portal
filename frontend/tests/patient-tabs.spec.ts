import '@angular/compiler';
import { HttpClient } from '@angular/common/http';
import {
  createEnvironmentInjector,
  DestroyRef,
  EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { EWeekDayIndex } from '../../src/shared/week-day-index';
import { BehaviorSubject, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { IPatientContact } from '../src/app/shared/models/contact.model';
import { PatientModel } from '../src/app/shared/models/patient.model';
import { NotificationService } from '../src/app/core/services/notification.service';
import { PatientActivityService } from '../src/app/pages/patients/services/patient-activity.service';
import {
  type IPatientCare,
  PatientCareService,
} from '../src/app/pages/patients/services/patient-care.service';
import { PatientContactsService } from '../src/app/pages/patients/services/patient-contacts.service';
import { PatientPersonalInfoService } from '../src/app/pages/patients/services/patient-personal-info.service';
import { UnsavedChangesService } from '../src/app/core/services/unsaved-changes.service';
import { PatientFormService } from '../src/app/pages/patients/pages/patient/patient-form.service';
import { PatientActivityComponent } from '../src/app/pages/patients/pages/patient/tabs/patient-activity/patient-activity.component';
import { PatientCareComponent } from '../src/app/pages/patients/pages/patient/tabs/patient-care/patient-care.component';
import { PatientContactsComponent } from '../src/app/pages/patients/pages/patient/tabs/patient-contacts/patient-contacts.component';
import { PatientPersonalComponent } from '../src/app/pages/patients/pages/patient/tabs/patient-personal/patient-personal.component';

const patientId = 'patient/1';
const patientUrl = '/api/patients/patient%2F1';
const details = {
  name: 'Jane',
  surname: 'Doe',
  birthday: '2000-01-01',
  birthPlace: 'Rome',
  fiscalCode: 'ABC123',
  residentPlace: 'Rome',
  residentAddress: 'A',
  livingAddress: 'B',
  email: '',
  phoneNumber: '',
  whatsappNumber: '',
  notes: '',
};

function routeFor(
  data: Record<string, unknown>,
  id = patientId,
): ActivatedRoute {
  return {
    data: new BehaviorSubject(data),
    snapshot: {
      data,
      parent: { paramMap: convertToParamMap(id ? { id } : {}) },
    },
  } as unknown as ActivatedRoute;
}

describe('patient tab forms and API calls', () => {
  let injector: EnvironmentInjector;
  const builder = new FormBuilder().nonNullable;
  const http = { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() };
  const notifications = { success: vi.fn(), error: vi.fn() };
  const unsavedChanges = { canLeave: vi.fn() };
  let forms: PatientFormService;
  let destroyRef: DestroyRef;

  beforeEach(() => {
    vi.resetAllMocks();
    http.get.mockReturnValue(of([]));
    injector = createEnvironmentInjector(
      [],
      null as unknown as EnvironmentInjector,
    );
    destroyRef = injector.get(DestroyRef);
    forms = new PatientFormService(
      unsavedChanges as unknown as UnsavedChangesService,
      notifications as unknown as NotificationService,
    );
  });

  afterEach(() => injector.destroy());

  function personal(id: string, patient: PatientModel | null) {
    const url = '/patients/patient/personal';
    const router = {
      url,
      createUrlTree: vi.fn(),
      navigateByUrl: vi.fn().mockResolvedValue(true),
    };
    const component = new PatientPersonalComponent(
      builder,
      routeFor({ details: { id, isNew: !id, patient } }, id),
      router as unknown as Router,
      new PatientPersonalInfoService(http as unknown as HttpClient),
      destroyRef,
      forms,
    );
    component.ngOnInit();
    return { component, router };
  }

  it('blocks an invalid create, then creates from personal info and navigates to the saved patient', async () => {
    const { component, router } = personal('', null);
    expect(component.form.controls.residentPlace.touched).toBe(false);
    await component.save();
    expect(http.post).not.toHaveBeenCalled();
    expect(component.form.controls.residentPlace.touched).toBe(true);
    expect(component.form.pristine).toBe(true);

    const phoneNumber = '39-3331234567';
    const payload = { ...details, phoneNumber, whatsappNumber: phoneNumber };
    http.post.mockReturnValue(of({ ...payload, id: patientId }));
    component.form.patchValue({ ...details, phoneNumber });
    await component.save();

    expect(http.post).toHaveBeenCalledExactlyOnceWith('/api/patients', payload);
    expect(router.createUrlTree).toHaveBeenCalledWith([
      '/patients',
      patientId,
      'personal',
    ]);
    expect(router.navigateByUrl).toHaveBeenCalledOnce();
    expect(component.form.pristine).toBe(true);
  });

  it('saves existing personal info and refreshes route data for the header', async () => {
    const existing = {
      ...details,
      phoneNumber: '39-3331234567',
      whatsappNumber: '39-3337654321',
    };
    const { component, router } = personal(
      patientId,
      new PatientModel(existing),
    );
    const residentPlace = component.form.controls.residentPlace;
    expect(residentPlace.value).toBe('Rome');
    residentPlace.setValue('   ');
    residentPlace.markAsDirty();
    await component.save();
    expect(http.patch).not.toHaveBeenCalled();

    http.patch.mockReturnValue(of({ ...existing, residentPlace: 'Milan' }));
    residentPlace.setValue(' Milan ');
    await component.save();

    expect(http.patch).toHaveBeenCalledExactlyOnceWith(patientUrl, {
      ...existing,
      residentPlace: 'Milan',
    });
    expect(http.post).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith(router.url, {
      replaceUrl: true,
      onSameUrlNavigation: 'reload',
    });
    expect(component.form.pristine).toBe(true);
  });

  it('blocks a second submission while the first save is pending', async () => {
    const { component } = personal(patientId, new PatientModel(details));
    const response = new Subject<typeof details>();
    http.patch.mockReturnValue(response);
    component.form.controls.name.setValue('Janet');
    component.form.controls.name.markAsDirty();

    const saving = component.save();
    await component.save();
    expect(http.patch).toHaveBeenCalledOnce();
    expect(forms.saving()).toBe(true);
    component.canLeave();
    expect(unsavedChanges.canLeave).toHaveBeenCalledWith(true, true);

    response.next({ ...details, name: 'Janet' });
    await saving;
    expect(forms.saving()).toBe(false);
    expect(component.form.pristine).toBe(true);
  });

  it('keeps failed edits dirty and allows retrying', async () => {
    const { component, router } = personal(
      patientId,
      new PatientModel(details),
    );
    http.patch
      .mockReturnValueOnce(throwError(() => new Error('Save failed')))
      .mockReturnValueOnce(of({ ...details, notes: 'Draft' }));
    component.form.controls.notes.setValue('Draft');
    component.form.controls.notes.markAsDirty();
    await component.save();

    expect(component.form.controls.notes.value).toBe('Draft');
    expect(component.form.dirty).toBe(true);
    expect(forms.saving()).toBe(false);
    expect(notifications.error).toHaveBeenCalledOnce();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    component.canLeave();
    expect(unsavedChanges.canLeave).toHaveBeenCalledWith(true, false);

    await component.save();
    expect(http.patch).toHaveBeenCalledTimes(2);
    expect(component.form.pristine).toBe(true);
  });

  function care(record: IPatientCare | null): PatientCareComponent {
    const component = new PatientCareComponent(
      builder,
      routeFor({ care: record }),
      new PatientCareService(http as unknown as HttpClient),
      destroyRef,
      forms,
    );
    component.ngOnInit();
    return component;
  }

  const savedCare: IPatientCare = {
    id: 'care',
    diagnosis: null,
    diagnosisDate: null,
    notes: null,
    treatments: [
      {
        id: 'old-1',
        treatment: 'logo',
        frequency: [EWeekDayIndex.monday],
        therapistIds: ['therapist-1'],
      },
      {
        id: 'old-2',
        treatment: 'tnpm',
        frequency: [EWeekDayIndex.sunday],
        therapistIds: [],
      },
    ],
  };

  it('creates missing care and uses PATCH for the next save', async () => {
    const component = care(null);
    http.post.mockReturnValue(of({ ...savedCare, diagnosis: 'Initial' }));
    http.patch.mockReturnValue(of({ ...savedCare, diagnosis: 'Follow-up' }));
    component.form.controls.diagnosis.setValue('Initial');
    component.form.controls.diagnosis.markAsDirty();
    await component.save();
    component.form.controls.diagnosis.setValue('Follow-up');
    component.form.controls.diagnosis.markAsDirty();
    await component.save();
    expect(http.post).toHaveBeenCalledExactlyOnceWith(patientUrl + '/care', {
      diagnosis: 'Initial',
      diagnosisDate: null,
      notes: null,
      treatments: undefined,
    });
    expect(http.patch).toHaveBeenCalledExactlyOnceWith(patientUrl + '/care', {
      diagnosis: 'Follow-up',
      diagnosisDate: null,
      notes: null,
      treatments: undefined,
    });
  });

  it('requires weekdays and saves numeric indexes with optional therapist assignments', async () => {
    const component = care(null);
    component.addTreatment();
    const group = component.form.controls.treatments.at(0);
    group.controls.treatment.setValue('logo');
    await component.save();
    expect(http.post).not.toHaveBeenCalled();

    const frequency = [
      EWeekDayIndex.monday,
      EWeekDayIndex.saturday,
      EWeekDayIndex.sunday,
    ];
    const therapistIds = ['therapist-1', 'therapist-2'];
    group.patchValue({ frequency, therapistIds });
    http.post.mockReturnValue(
      of({
        ...savedCare,
        treatments: [
          { id: 'saved', treatment: 'logo', frequency, therapistIds },
        ],
      }),
    );
    await component.save();

    expect(http.post).toHaveBeenCalledExactlyOnceWith(patientUrl + '/care', {
      diagnosis: null,
      diagnosisDate: null,
      notes: null,
      treatments: [{ treatment: 'logo', frequency: [1, 6, 7], therapistIds }],
    });
    expect(component.form.controls.treatments.at(0).getRawValue()).toEqual({
      treatment: 'logo',
      frequency,
      therapistIds,
    });
  });

  it('sends the entire remaining treatment list after removal, then clears it with an empty array', async () => {
    const component = care(savedCare);
    const [, kept] = savedCare.treatments;
    http.patch
      .mockReturnValueOnce(of({ ...savedCare, treatments: [kept] }))
      .mockReturnValueOnce(of({ ...savedCare, treatments: [] }));
    component.removeTreatment(0);
    await component.save();
    expect(http.patch).toHaveBeenNthCalledWith(1, patientUrl + '/care', {
      diagnosis: null,
      diagnosisDate: null,
      notes: null,
      treatments: [{ treatment: 'tnpm', frequency: [7], therapistIds: [] }],
    });

    component.removeTreatment(0);
    await component.save();
    expect(http.patch).toHaveBeenNthCalledWith(2, patientUrl + '/care', {
      diagnosis: null,
      diagnosisDate: null,
      notes: null,
      treatments: [],
    });
    expect(component.form.controls.treatments.length).toBe(0);
  });

  it('requires a school for student activity and clears class info when switching to work', async () => {
    const component = new PatientActivityComponent(
      builder,
      routeFor({ activity: null }),
      new PatientActivityService(http as unknown as HttpClient),
      destroyRef,
      forms,
    );
    const classInfo = { class: '2A', section: null, schoolYear: '2024-2025' };
    component.ngOnInit();
    component.form.patchValue({
      activity: 'student',
      student: { class: '2A', schoolYear: classInfo.schoolYear },
    });
    component.form.controls.activity.markAsDirty();
    await component.save();
    expect(http.post).not.toHaveBeenCalled();

    const student = {
      activity: 'student',
      schoolId: 'school',
      classInfo,
      profession: null,
    };
    http.post.mockReturnValue(of({ id: 'activity', ...student }));
    component.updateSchool('school');
    await component.save();
    expect(http.post).toHaveBeenCalledExactlyOnceWith(
      patientUrl + '/activity',
      student,
    );

    const work = {
      activity: 'work',
      schoolId: null,
      classInfo: null,
      profession: 'Teacher',
    };
    http.patch.mockReturnValue(of({ id: 'activity', ...work }));
    component.form.patchValue({ activity: 'work', profession: ' Teacher ' });
    component.form.controls.activity.markAsDirty();
    await component.save();
    expect(http.patch).toHaveBeenCalledExactlyOnceWith(
      patientUrl + '/activity',
      work,
    );
  });

  function getContactsTab(
    contacts: IPatientContact[],
  ): PatientContactsComponent {
    const component = runInInjectionContext(
      injector,
      () =>
        new PatientContactsComponent(
          routeFor({ contacts }),
          new PatientContactsService(http as unknown as HttpClient),
          destroyRef,
          unsavedChanges as unknown as UnsavedChangesService,
          notifications as unknown as NotificationService,
        ),
    );
    component.ngOnInit();
    return component;
  }

  const contact = {
    ...details,
    relation: 'parent',
    profession: 'teacher',
    phoneNumber: '12345678',
    residentPlace: 'Rome',
    livingAddress: 'Via Roma 1',
    whatsappNumber: null,
  };
  const saved = { ...contact, id: 'contact/1', createdAt: '2025-01-01' };

  it('creates and deletes contacts immediately and retains the list on failure', async () => {
    const component = getContactsTab([]);
    component.contactDialog.set({});
    http.post.mockReturnValue(of([saved]));
    await component.saveContact(contact);
    expect(http.post).toHaveBeenCalledExactlyOnceWith(
      patientUrl + '/contacts',
      contact,
    );
    expect(component.contactDialog()).toBeNull();
    expect(component.contacts()).toEqual([saved]);

    http.delete
      .mockReturnValueOnce(throwError(() => new Error('Delete failed')))
      .mockReturnValueOnce(of([]));
    await component.removeContact(saved.id);
    expect(component.contacts()).toEqual([saved]);
    expect(notifications.error).toHaveBeenCalledOnce();
    await component.removeContact(saved.id);
    expect(http.delete).toHaveBeenLastCalledWith(
      patientUrl + '/contacts/contact%2F1',
    );
    expect(component.contacts()).toEqual([]);
    expect(http.patch).not.toHaveBeenCalled();
  });

  it('updates the selected contact and keeps the edit dialog open on failure', async () => {
    const otherContact = { ...saved, id: 'contact/2' };
    const component = getContactsTab([saved, otherContact]);
    const payload = {
      ...contact,
      residentPlace: 'Milan',
      livingAddress: 'Via Milano 2',
    };
    const updatedContact = { ...saved, ...payload };
    component.contactDialog.set({ contact: saved });
    http.patch
      .mockReturnValueOnce(throwError(() => new Error('Update failed')))
      .mockReturnValueOnce(of(updatedContact));

    await component.saveContact(payload);
    expect(component.contacts()).toEqual([saved, otherContact]);
    expect(component.contactDialog()).toEqual({ contact: saved });
    expect(notifications.error).toHaveBeenCalledOnce();

    await component.saveContact(payload);
    expect(http.patch).toHaveBeenLastCalledWith(
      patientUrl + '/contacts/contact%2F1',
      payload,
    );
    expect(component.contacts()).toEqual([updatedContact, otherContact]);
    expect(component.contactDialog()).toBeNull();
  });
});
