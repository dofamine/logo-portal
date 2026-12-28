import type { Routes } from '@angular/router';

export const analyticsRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./analytics.page').then((m) => m.AnalyticsPage),
    title: 'ui.analytics',
  },
];
