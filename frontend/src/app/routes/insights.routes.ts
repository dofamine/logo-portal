import type { Routes } from '@angular/router';
import { workloadRoutes } from '../pages/workload/workload.routes';

export const insightsRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'projected-workload' },
  ...workloadRoutes,
  {
    path: 'analytics',
    loadChildren: () =>
      import('../pages/analytics/analytics.routes').then(
        (m) => m.analyticsRoutes,
      ),
  },
];
