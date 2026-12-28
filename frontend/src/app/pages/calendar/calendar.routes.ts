import type { Routes } from '@angular/router';

export const calendarRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./calendar.page').then((m) => m.CalendarPage),
    title: 'calendar.title',
  },
];
