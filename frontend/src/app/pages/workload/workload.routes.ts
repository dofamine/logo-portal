import type { Routes } from '@angular/router';

export const workloadRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./workload.page').then((m) => m.WorkloadPage),
    title: 'workload.title',
  },
];
