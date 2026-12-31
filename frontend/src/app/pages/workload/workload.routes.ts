import type { Routes } from '@angular/router';

export const workloadRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'current',
  },
  {
    path: 'current',
    loadComponent: () => import('./workload.page').then((m) => m.WorkloadPage),
    title: 'workload.current',
  },
  {
    path: 'projected',
    loadComponent: () =>
      import('./pages/projected-workload/projected-workload.page').then(
        (m) => m.ProjectedWorkloadPage,
      ),
    title: 'workload.projected',
  },
];
