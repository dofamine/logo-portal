import type { Routes } from '@angular/router';

export const tasksRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./tasks.page').then((m) => m.TasksPage),
    title: 'tasks.tasks',
  },
  { path: 'my-tasks', pathMatch: 'full', redirectTo: '' },
];
