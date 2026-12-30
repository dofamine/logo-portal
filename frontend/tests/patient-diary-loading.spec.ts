import '@angular/compiler';
import {
  createEnvironmentInjector,
  DestroyRef,
  type EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { type ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Observable } from 'rxjs';
import { expect, it, vi } from 'vitest';
import type { NotificationService } from '../src/app/core/services/notification.service';
import type { UnsavedChangesService } from '../src/app/core/services/unsaved-changes.service';
import type { UserService } from '../src/app/core/services/user.service';
import { PatientDiaryComponent } from '../src/app/pages/patients/pages/patient/tabs/patient-diary/patient-diary.component';
import type { PatientNoteService } from '../src/app/pages/patients/services/patient-note.service';
import type { IPatientNotePage } from '../src/app/shared/models/patient-note.model';

it('cancels stale diary searches during debounce and on patient navigation', () => {
  vi.useFakeTimers();
  const injector = createEnvironmentInjector(
    [],
    null as unknown as EnvironmentInjector,
  );
  const routeData = new BehaviorSubject({
    notes: { notes: [], nextCursor: null },
  });
  const route = {
    data: routeData,
    snapshot: { parent: { paramMap: convertToParamMap({ id: 'patient-1' }) } },
  } as unknown as ActivatedRoute;
  const cancel = vi.fn();
  const getNotes = vi.fn(() => new Observable<IPatientNotePage>(() => cancel));

  try {
    const diary = runInInjectionContext(
      injector,
      () =>
        new PatientDiaryComponent(
          route,
          { getNotes } as unknown as PatientNoteService,
          {} as UserService,
          {} as NotificationService,
          {} as UnsavedChangesService,
          injector.get(DestroyRef),
        ),
    );
    diary.ngOnInit();
    diary.noteFilters.controls.search.setValue('initial');
    vi.advanceTimersByTime(300);
    expect(getNotes).toHaveBeenLastCalledWith('patient-1', null, {
      search: 'initial',
      sort: 'desc',
    });

    diary.noteFilters.controls.search.setValue('new search');
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(getNotes).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    expect(getNotes).toHaveBeenLastCalledWith('patient-1', null, {
      search: 'new search',
      sort: 'desc',
    });

    routeData.next({ notes: { notes: [], nextCursor: null } });
    expect(cancel).toHaveBeenCalledTimes(2);
    expect(diary.loadingNotes()).toBe(false);
  } finally {
    injector.destroy();
    vi.useRealTimers();
  }
});
