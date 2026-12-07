import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('./pages/admin/admin-shell.component').then(m => m.AdminShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      { path: 'overview', loadComponent: () => import('./pages/admin/admin-overview.component').then(m => m.AdminOverviewComponent) },
      { path: 'users', loadComponent: () => import('./pages/admin/admin-users.component').then(m => m.AdminUsersComponent) },
      { path: 'activity', loadComponent: () => import('./pages/admin/admin-activity.component').then(m => m.AdminActivityComponent) },
    ],
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/shell.component').then(m => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard.component').then(m => m.DashboardComponent) },
      { path: 'documents', loadComponent: () => import('./pages/documents.component').then(m => m.DocumentsComponent) },
      { path: 'upload', loadComponent: () => import('./pages/upload.component').then(m => m.UploadComponent) },
      { path: 'assistant', loadComponent: () => import('./pages/assistant.component').then(m => m.AssistantComponent) },
      { path: 'categories', loadComponent: () => import('./pages/categories.component').then(m => m.CategoriesComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
