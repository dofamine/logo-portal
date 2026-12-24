import '@angular/compiler';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { FormBuilder } from '@angular/forms';
import { Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EPatientStatus } from '../../src/generated/prisma/enums';
import {
  type IPatientPreview,
  PatientPreviewModel,
} from '../src/app/shared/models/patient.model';
import { NotificationService } from '../src/app/core/services/notification.service';
import type {
  IPatientListPage,
  IPatientListQuery,
  PatientService,
} from '../src/app/pages/patients/services/patient.service';
import { PatientsPage } from '../src/app/pages/patients/patients.page';

describe('Patients loading', () => {
  let injector: EnvironmentInjector;
  let page: PatientsPage;
  let requests: {
    query: IPatientListQuery;
    cursor: string | null;
    response: Subject<IPatientListPage>;
  }[];
  let notify: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    requests = [];
    notify = vi.fn();
    const service = {
      getPatients(query: IPatientListQuery, cursor: string | null) {
        const response = new Subject<IPatientListPage>();
        requests.push({ query, cursor, response });
        return response;
      },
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

  function finish(
    index: number,
    patients: IPatientPreview[],
    nextCursor: string | null = null,
  ): void {
    requests[index].response.next({ patients, nextCursor });
    requests[index].response.complete();
  }

  it('appends one page per load and stops once the cursor is empty', () => {
    const patients = Array.from(
      { length: 30 },
      (_, index) => new PatientPreviewModel({ id: String(index) }),
    );
    finish(0, patients, '29');

    page.loadMorePatients();
    page.loadMorePatients();
    expect(requests.map(({ cursor }) => cursor)).toEqual([null, '29']);
    expect(page.tablePatients()).toHaveLength(30);

    finish(1, [new PatientPreviewModel({ id: '30' })]);
    page.loadMorePatients();
    expect(page.tablePatients()).toHaveLength(31);
    expect(requests).toHaveLength(2);
  });

  it('keeps loaded rows when a later page fails and retries the same cursor', () => {
    finish(0, [new PatientPreviewModel({ id: 'first' })], 'first');
    page.loadMorePatients();
    requests[1].response.error(new Error('Unavailable'));

    expect(page.loadMoreFailed()).toBe(true);
    expect(page.data()).toHaveLength(1);
    expect(notify).toHaveBeenCalledOnce();
    page.loadMorePatients();
    expect(requests[2].cursor).toBe('first');
    finish(2, [new PatientPreviewModel({ id: 'second' })]);
    expect(page.data().map(({ id }) => id)).toEqual(['first', 'second']);
  });

  it('provides display names and ages for rows loaded from the server', () => {
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    finish(0, [
      new PatientPreviewModel({
        id: 'patient',
        name: 'Mario',
        surname: 'Rossi',
        birthday: '2000-01-02',
      }),
      new PatientPreviewModel({ id: 'empty' }),
    ]);
    expect(page.tablePatients()[0]).toMatchObject({
      displayName: 'Rossi Mario',
      ageInMonths: 322,
      birthday: '2000-01-02',
    });
    expect(page.tablePatients()[1]).toMatchObject({
      ageInMonths: null,
      birthday: '',
    });
  });

  it('restarts from the first page when filters or sorting change', () => {
    finish(0, [new PatientPreviewModel({ id: 'first' })], 'first');
    page.loadMorePatients();
    page.filtersForm.controls.status.setValue([EPatientStatus.deactivated]);
    page.filtersForm.controls.creatorIds.setValue(['outside-first-page']);
    page['sortPatients']({ field: 'ageInMonths', order: -1 });

    expect(requests[4]).toMatchObject({
      cursor: null,
      query: {
        statuses: [EPatientStatus.deactivated],
        creatorIds: ['outside-first-page'],
        sortField: 'ageInMonths',
        sortOrder: 'desc',
      },
    });
    finish(1, [new PatientPreviewModel({ id: 'stale' })]);
    expect(page.data()).toEqual([]);
  });

  it('offers creators who are outside the currently loaded rows', () => {
    const creator = {
      id: 'outside',
      name: 'Alex',
      surname: 'Smith',
      email: 'alex@example.com',
    };
    requests[0].response.next({
      patients: [],
      nextCursor: null,
      creators: [creator],
    });
    requests[0].response.complete();
    expect(page.creatorOptions()).toEqual([
      { label: 'Alex Smith (alex@example.com)', value: 'outside' },
    ]);
  });

  it('debounces search and clears the filters back to defaults', () => {
    page.filtersForm.controls.search.setValue('Mar');
    page.filtersForm.controls.search.setValue(' Mario ');
    vi.advanceTimersByTime(250);
    expect(requests).toHaveLength(2);
    expect(requests[1].query.search).toBe('Mario');

    page['clearFilters']();
    expect(requests[2].query).toMatchObject({
      search: '',
      creatorIds: [],
      statuses: [EPatientStatus.active, EPatientStatus.pending],
    });
  });

  it('allows retrying the first page and ignores responses after destruction', () => {
    requests[0].response.error(new Error('Unavailable'));
    expect(page.isDataLoadingFailed()).toBe(true);
    page.getPatients();
    expect(page.isDataLoadingFailed()).toBe(false);

    injector.destroy();
    finish(1, [new PatientPreviewModel({ id: 'stale' })]);
    expect(page.data()).toEqual([]);
  });
});
