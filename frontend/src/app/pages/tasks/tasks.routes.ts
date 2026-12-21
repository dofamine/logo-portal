import type { Routes } from '@angular/router';

export const tasksRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'my-tasks' },
  {
    path: 'my-tasks',
    loadComponent: () => import('./tasks.page').then((m) => m.TasksPage),
    title: 'tasks.myTasks',
  },
];
