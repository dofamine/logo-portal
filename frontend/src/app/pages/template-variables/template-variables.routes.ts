import type { Routes } from '@angular/router';

export const templateVariablesRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () =>
      import('./template-variables.page').then((m) => m.TemplateVariablesPage),
    title: 'Template Variables · Logo Portal',
  },
];
