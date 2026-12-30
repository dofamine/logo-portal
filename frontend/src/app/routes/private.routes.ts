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
        title: 'ui.yourWorkspaceLogoPortal',
      },
      {
        path: 'profile/:userId',
        canActivate: [profileGuard],
        canDeactivate: [unsavedChangesGuard],
        resolve: { profile: profileResolver },
        loadComponent: () =>
          import('../pages/profile/profile.page').then((m) => m.ProfilePage),
        title: 'ui.profileLogoPortal',
      },
      {
        path: 'users',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('../pages/users/users.page').then((m) => m.UsersPage),
        title: 'ui.usersLogoPortal',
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
        path: 'task-board',
        loadChildren: () =>
          import('../pages/tasks/tasks.routes').then((m) => m.tasksRoutes),
      },
      {
        path: 'calendar',
        loadChildren: () =>
          import('../pages/calendar/calendar.routes').then(
            (m) => m.calendarRoutes,
          ),
      },
      {
        path: 'workload',
        canActivate: [adminGuard],
        loadChildren: () =>
          import('../pages/workload/workload.routes').then(
            (m) => m.workloadRoutes,
          ),
      },
      {
        path: 'analytics',
        loadChildren: () =>
          import('../pages/analytics/analytics.routes').then(
            (m) => m.analyticsRoutes,
          ),
      },
      {
        path: 'documents',
        loadChildren: () =>
          import('../pages/documents/documents.routes').then(
            (m) => m.documentsRoutes,
          ),
      },
      {
        path: 'template-documents',
        pathMatch: 'full',
        redirectTo: 'documents/templates',
      },
      {
        path: 'template-variables',
        pathMatch: 'full',
        redirectTo: 'documents/variables',
      },
    ],
  },
];
