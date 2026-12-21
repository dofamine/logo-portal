import '@angular/compiler';
import {
  createEnvironmentInjector,
  type EnvironmentInjector,
} from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ISchool } from '../src/app/shared/models/school.model';
import { SchoolService } from '../src/app/core/services/school.service';
import { SchoolsPage } from '../src/app/pages/schools/schools.page';

const item: ISchool = {
  id: 'first',
  name: 'Example',
  address: 'Example Street',
  plesso: 'Example Campus',
  email: 'example@example.com',
  phoneNumber: '39-123456789',
  notes: '',
  createdAt: '2026-11-20T10:00:00Z',
};

describe('Schools table loading', () => {
  let injector: EnvironmentInjector;
  let page: SchoolsPage;

  function create(fetch: ReturnType<typeof vi.fn>) {
    injector = createEnvironmentInjector(
      [{ provide: SchoolService, useValue: { getSchools: fetch } }],
      null as unknown as EnvironmentInjector,
    );
    page = new SchoolsPage(injector.get(SchoolService));
    page.ngOnInit();
    return page;
  }

  afterEach(() => {
    page?.ngOnDestroy();
    injector?.destroy();
  });

  it('loads the complete list in one request', async () => {
    let finish!: (schools: (typeof item)[]) => void;
    const fetch = vi.fn(
      () =>
        new Promise<(typeof item)[]>((resolve) => {
          finish = resolve;
        }),
    );
    const page = create(fetch);
    expect(page.items()).toEqual([]);
    expect(page.loading()).toBe(true);

    finish([item, { ...item, id: 'second' }]);
    await vi.waitFor(() => expect(page.loading()).toBe(false));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(page.items().map((row) => row.id)).toEqual(['first', 'second']);
    expect(page.error()).toBe('');
  });

  it('reports a list request failure', async () => {
    const page = create(vi.fn().mockRejectedValue(new Error('Unavailable')));
    await vi.waitFor(() => expect(page.loading()).toBe(false));
    expect(page.items()).toEqual([]);
    expect(page.error()).not.toBe('');
  });

  it('ignores a response after leaving the page', async () => {
    let finish!: (schools: (typeof item)[]) => void;
    const fetch = vi.fn(
      () =>
        new Promise<(typeof item)[]>((resolve) => {
          finish = resolve;
        }),
    );
    const page = create(fetch);
    page.ngOnDestroy();
    finish([item]);
    await Promise.resolve();
    expect(page.items()).toEqual([]);
  });
});
