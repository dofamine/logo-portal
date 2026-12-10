import type { Routes } from '@angular/router';
import { authGuard } from '../core/guards/auth.guard';
import { adminGuard } from '../core/guards/admin.guard';
import { profileGuard } from '../core/guards/profile.guard';
import { unsavedChangesGuard } from '../core/guards/unsaved-changes.guard';
import { profileResolver } from '../core/resolvers/profile.resolver';

export const privateRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('../shared/layouts/private-layout/private-layout.component').then(
        (m) => m.PrivateLayoutComponent,
      ),
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('../pages/dashboard/dashboard.page').then(
            (m) => m.DashboardPage,
          ),
        title: 'Your workspace · Logo Portal',
      },
      {
        path: 'profile/:userId',
        canActivate: [profileGuard],
        canDeactivate: [unsavedChangesGuard],
        resolve: { profile: profileResolver },
        loadComponent: () =>
          import('../pages/profile/profile.page').then((m) => m.ProfilePage),
        title: 'Profile · Logo Portal',
      },
      {
        path: 'users',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('../pages/users/users.page').then((m) => m.UsersPage),
        title: 'Users · Logo Portal',
      },
      {
        path: 'schools',
        loadChildren: () =>
          import('../pages/schools/schools.routes').then(
            (m) => m.schoolsRoutes,
          ),
      },
      {
        path: 'patients',
        loadChildren: () =>
          import('../pages/patients/patients.routes').then(
            (m) => m.patientsRoutes,
          ),
      },
      {
        path: 'template-documents',
        loadChildren: () =>
          import('../pages/template-documents/template-documents.routes').then(
            (m) => m.templateDocumentsRoutes,
          ),
      },
      {
        path: 'template-variables',
        loadChildren: () =>
          import('../pages/template-variables/template-variables.routes').then(
            (m) => m.templateVariablesRoutes,
          ),
      },
    ],
  },
];
