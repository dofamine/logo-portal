import '@angular/compiler';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  createEnvironmentInjector,
  EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import {
  ActivatedRouteSnapshot,
  convertToParamMap,
  RedirectCommand,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { DialogService } from 'primeng/dynamicdialog';
import { Subject, throwError } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { unsavedChangesGuard } from '../src/app/core/guards/unsaved-changes.guard';
import { LanguageService } from '../src/app/core/i18n/language.service';
import { EPatientFileType } from '../../src/generated/prisma/enums';
import { PatientModel } from '../src/app/shared/models/patient.model';
import { NotificationService } from '../src/app/core/services/notification.service';
import { PatientCareService } from '../src/app/pages/patients/services/patient-care.service';
import { UnsavedChangesService } from '../src/app/core/services/unsaved-changes.service';
import { patientsRoutes } from '../src/app/pages/patients/patients.routes';
import {
  careResolver,
  personalInfoResolver,
} from '../src/app/pages/patients/resolvers/patient-tab.resolvers';

const routerState = {} as RouterStateSnapshot;

function tabSnapshot(
  id?: string,
  patient?: PatientModel,
): ActivatedRouteSnapshot {
  return {
    parent: {
      paramMap: convertToParamMap(id ? { id } : {}),
      data: { patient },
    },
  } as unknown as ActivatedRouteSnapshot;
}

describe('patient routing', () => {
  it('guards each tab and makes only Personal Info available on the new patient route', () => {
    const create = patientsRoutes.find((route) => route.path === 'new');
    const details = patientsRoutes.find((route) => route.path === ':id');
    expect(
      create?.children
        ?.filter((route) => route.loadComponent)
        .map((route) => route.path),
    ).toEqual(['']);
    expect(create?.children?.[0].canDeactivate).toContain(unsavedChangesGuard);
    expect(create?.children?.[1].redirectTo).toBe('/patients/new');
    const tabs =
      details?.children?.filter((route) => route.loadComponent) ?? [];
    expect(tabs.map((route) => route.path)).toEqual([
      'personal',
      'care',
      'activity',
      'personal-documents',
      'medical-documents',
      'contacts',
      'diary',
      'calendar',
    ]);
    expect(
      tabs.find((tab) => tab.path === 'personal-documents')?.data?.[
        'documentType'
      ],
    ).toBe(EPatientFileType.personal);
    expect(
      tabs.find((tab) => tab.path === 'medical-documents')?.data?.[
        'documentType'
      ],
    ).toBe(EPatientFileType.medical);
    expect(
      details?.children?.find((route) => route.path === 'documents')
        ?.redirectTo,
    ).toBe('personal-documents');
    for (const tab of tabs) {
      expect(tab.resolve).toBeDefined();
      expect(tab.canDeactivate).toContain(unsavedChangesGuard);
      expect(tab.runGuardsAndResolvers).toBeTypeOf('function');
      if (typeof tab.runGuardsAndResolvers === 'function') {
        expect(
          tab.runGuardsAndResolvers(
            tabSnapshot('first'),
            tabSnapshot('second'),
          ),
        ).toBe(true);
        expect(
          tab.runGuardsAndResolvers(tabSnapshot('first'), tabSnapshot('first')),
        ).toBe(false);
      }
    }
  });

  it('resolves create or edit mode from the parent ID and reuses the resolved patient', () => {
    const patient = new PatientModel({ name: 'Jane' });
    expect(personalInfoResolver(tabSnapshot(), routerState)).toEqual({
      id: '',
      isNew: true,
      patient: null,
    });
    expect(
      personalInfoResolver(tabSnapshot('p', patient), routerState),
    ).toEqual({ id: 'p', isNew: false, patient });
  });

  it.each([404, 500])(
    'handles a care API response with status %s',
    async (status) => {
      const get = vi.fn(() =>
        throwError(() => new HttpErrorResponse({ status })),
      );
      const notifyError = vi.fn();
      const createUrlTree = vi.fn();
      const injector = createEnvironmentInjector(
        [
          {
            provide: PatientCareService,
            useValue: new PatientCareService({ get } as unknown as HttpClient),
          },
          { provide: NotificationService, useValue: { error: notifyError } },
          { provide: Router, useValue: { createUrlTree } },
        ],
        null as unknown as EnvironmentInjector,
      );

      try {
        const result = await runInInjectionContext(injector, () =>
          careResolver(tabSnapshot('p/1'), routerState),
        );
        expect(get).toHaveBeenCalledExactlyOnceWith('/api/patients/p%2F1/care');
        if (status === 404) {
          expect(result).toBeNull();
          expect(notifyError).not.toHaveBeenCalled();
        } else {
          expect(result).toBeInstanceOf(RedirectCommand);
          expect(createUrlTree).toHaveBeenCalledWith(['/patients']);
          expect(notifyError).toHaveBeenCalledOnce();
        }
      } finally {
        injector.destroy();
      }
    },
  );
});

describe('patient navigation protection', () => {
  it('blocks while saving and prompts once for concurrent attempts to leave a dirty tab', async () => {
    const onClose = new Subject<boolean>();
    const onDestroy = new Subject<void>();
    const open = vi.fn(() => ({
      onClose,
      onDestroy,
      destroy: () => onDestroy.next(),
    }));
    const injector = createEnvironmentInjector(
      [
        UnsavedChangesService,
        { provide: DialogService, useValue: { open } },
        {
          provide: LanguageService,
          useValue: { translate: (key: string) => key },
        },
      ],
      null as unknown as EnvironmentInjector,
    );

    try {
      const service = injector.get(UnsavedChangesService);
      expect(service.canLeave(false, true)).toBe(false);
      expect(service.canLeave(false, false)).toBe(true);
      expect(open).not.toHaveBeenCalled();

      const tab = { canLeave: () => service.canLeave(true, false) };
      const leave = () =>
        unsavedChangesGuard(tab, tabSnapshot('p'), routerState, routerState);
      const pending = leave();
      expect(leave()).toBe(pending);
      expect(open).toHaveBeenCalledOnce();
      onClose.next(false);
      await expect(pending).resolves.toBe(false);

      const retry = leave();
      onClose.next(true);
      await expect(retry).resolves.toBe(true);
      expect(open).toHaveBeenCalledTimes(2);
    } finally {
      injector.destroy();
    }
  });
});
