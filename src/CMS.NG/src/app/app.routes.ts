import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    // Everything else needs a signed-in user.
    path: '',
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'app-roles' },
      {
        path: 'app-roles',
        loadComponent: () =>
          import('./features/app-roles/app-role-list/app-role-list').then((m) => m.AppRoleList),
      },
      {
        path: 'app-roles/new',
        loadComponent: () =>
          import('./features/app-roles/app-role-form/app-role-form').then((m) => m.AppRoleForm),
      },
      {
        path: 'app-roles/:id',
        loadComponent: () =>
          import('./features/app-roles/app-role-detail/app-role-detail').then((m) => m.AppRoleDetail),
      },
      {
        path: 'app-roles/:id/edit',
        loadComponent: () =>
          import('./features/app-roles/app-role-form/app-role-form').then((m) => m.AppRoleForm),
      },
      {
        path: 'profile',
        loadComponent: () => import('./features/auth/profile/profile').then((m) => m.Profile),
      },
      { path: '**', redirectTo: 'app-roles' },
    ],
  },
];
