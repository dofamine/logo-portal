import '@angular/compiler';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { FormBuilder } from '@angular/forms';
import type { Table } from 'primeng/table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EPatientStatus } from '../../src/generated/prisma/enums';
import {
  IPatientPreview,
  PatientPreviewModel,
} from '../src/app/shared/models/patient.model';
import { NotificationService } from '../src/app/core/services/notification.service';
import { PatientService } from '../src/app/pages/patients/services/patient.service';
import { PatientsPage } from '../src/app/pages/patients/patients.page';

describe('Patients loading', async () => {
  let injector: EnvironmentInjector;
  let page: PatientsPage;
  let requests: {
    resolve: (items: IPatientPreview[]) => void;
    reject: (error: Error) => void;
  }[];
  let notify: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    requests = [];
    notify = vi.fn();
    const service = {
      getPatients: () =>
        new Promise<IPatientPreview[]>((resolve, reject) => {
          requests.push({ resolve, reject });
        }),
    };
    injector = createEnvironmentInjector(
      [],
      null as unknown as EnvironmentInjector,
    );
    page = runInInjectionContext(
      injector,
      () =>
        new PatientsPage(
          service as unknown as PatientService,
          { error: notify } as unknown as NotificationService,
          new FormBuilder().nonNullable,
          injector.get(DestroyRef),
        ),
    );
    page.ngOnInit();
  });

  afterEach(() => {
    if (!injector.destroyed) injector.destroy();
    vi.useRealTimers();
  });

  async function finish(index: number, items: IPatientPreview[]) {
    requests[index].resolve(items);
    await Promise.resolve();
  }

  it('loads the full list once and ignores duplicate loading requests', async () => {
    page.getPatients();
    expect(requests).toHaveLength(1);
    const items = Array.from(
      { length: 120 },
      (_, i) => new PatientPreviewModel({ id: String(i) }),
    );
    await finish(0, items);
    expect(page.data()).toHaveLength(120);
    expect(page.tablePatients()).toHaveLength(120);
    expect(page.isDataLoading()).toBe(false);
  });

  it('provides the display name, dates and age in complete months for table sorting', async () => {
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    await finish(0, [
      new PatientPreviewModel({
        id: 'patient',
        name: 'Mario',
        surname: 'Rossi',
        fiscalCode: 'ABC123',
        email: 'mario@example.com',
        birthday: '2000-01-02',
        createdAt: '2026-11-20T10:00:00Z',
      }),
      new PatientPreviewModel({ id: 'empty' }),
    ]);
    expect(page.tablePatients()[0]).toMatchObject({
      displayName: 'Rossi Mario',
      ageInMonths: 322,
      birthday: '2000-01-02',
      createdAt: '2026-11-20T10:00:00Z',
    });
    expect(page.tablePatients()[1]).toMatchObject({
      ageInMonths: null,
      birthday: '',
      createdAt: '',
    });
    expect(requests).toHaveLength(1);
  });

  it('filters by multiple statuses and preserves the scheduled deletion date', async () => {
    const scheduledDeletionAt = '2036-12-23T12:00:00Z';
    await finish(0, [
      new PatientPreviewModel({ id: 'active', status: EPatientStatus.active }),
      new PatientPreviewModel({
        id: 'pending',
        status: EPatientStatus.pending,
      }),
      new PatientPreviewModel({
        id: 'deactivated',
        status: EPatientStatus.deactivated,
        scheduledDeletionAt,
      }),
    ]);
    expect(page.tablePatients().map(({ id }) => id)).toEqual([
      'active',
      'pending',
    ]);

    page.filtersForm.controls.status.setValue([EPatientStatus.deactivated]);
    expect(page.tablePatients()).toMatchObject([
      { id: 'deactivated', scheduledDeletionAt },
    ]);
    expect(requests).toHaveLength(1);
  });

  it('filters by multiple creator IDs alongside status and lists each creator once', async () => {
    const first = {
      id: 'alice',
      name: 'Alex',
      surname: 'Smith',
      email: 'alice@example.com',
    };
    const second = { ...first, id: 'alex', email: 'alex@example.com' };
    const third = { ...first, id: 'other', email: 'other@example.com' };
    await finish(0, [
      new PatientPreviewModel({ id: 'first', createdBy: first }),
      new PatientPreviewModel({ id: 'second', createdBy: second }),
      new PatientPreviewModel({ id: 'third', createdBy: third }),
      new PatientPreviewModel({
        id: 'deactivated',
        createdBy: first,
        status: EPatientStatus.deactivated,
      }),
    ]);

    expect(page.creatorOptions().map(({ value }) => value)).toEqual([
      second.id,
      first.id,
      third.id,
    ]);
    page.filtersForm.controls.creatorIds.setValue([first.id, second.id]);
    expect(page.tablePatients().map(({ id }) => id)).toEqual([
      'first',
      'second',
    ]);
  });

  it('resets the filters to their defaults and clears the native table state', () => {
    page.filtersForm.patchValue({
      search: 'Mario',
      status: [EPatientStatus.deactivated],
      creatorIds: ['creator-1'],
    });
    const clear = vi.fn();
    page['clearFilters']({ clear } as unknown as Table);
    expect(page.filtersForm.getRawValue()).toEqual({
      search: '',
      status: [EPatientStatus.active, EPatientStatus.pending],
      creatorIds: [],
    });
    expect(clear).toHaveBeenCalledOnce();
    expect(requests).toHaveLength(1);
  });

  it('allows retrying after an error', async () => {
    requests[0].reject(new Error('Unavailable'));
    await Promise.resolve();
    expect(page.isDataLoadingFailed()).toBe(true);
    expect(page.isDataLoading()).toBe(false);
    expect(notify).toHaveBeenCalledOnce();
    page.getPatients();
    expect(page.isDataLoadingFailed()).toBe(false);
    await finish(1, [new PatientPreviewModel({ id: 'saved' })]);
    expect(page.data().map((item) => item.id)).toEqual(['saved']);
  });

  it('ignores resolved requests after destruction', async () => {
    injector.destroy();
    await finish(0, [new PatientPreviewModel({ id: 'stale' })]);
    page.getPatients();
    expect(requests).toHaveLength(1);
    expect(page.data()).toEqual([]);
  });
});
