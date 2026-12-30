import type { Routes } from '@angular/router';

export const calendarRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('../../features/scheduling/components/calendar-editor/calendar-editor.component').then(
        (m) => m.CalendarEditorComponent,
      ),
    title: 'calendar.title',
  },
];
