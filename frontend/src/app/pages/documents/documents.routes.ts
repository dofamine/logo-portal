import type { Routes } from '@angular/router';

export const documentsRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'templates',
  },
  {
    path: 'templates',
    loadComponent: () =>
      import('../template-documents/template-documents.page').then(
        (m) => m.TemplateDocumentsPage,
      ),
    title: 'Template Documents · Logo Portal',
  },
  {
    path: 'variables',
    loadComponent: () =>
      import('../template-variables/template-variables.page').then(
        (m) => m.TemplateVariablesPage,
      ),
    title: 'Template Variables · Logo Portal',
  },
];
