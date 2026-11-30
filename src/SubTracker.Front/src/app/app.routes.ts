import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth/auth.guards';

/**
 * Маршрути SPA. Сторінки підвантажуються ліниво (окремі chunk-файли):
 * loadChildren — для цілої feature «Підписки», loadComponent — для окремих сторінок.
 * Усі розділи з даними вимагають входу (authGuard), «Категорії» — ще й ролі admin.
 */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'subscriptions' },
  {
    path: 'login',
    title: 'Вхід — SubTracker',
    loadComponent: () => import('./features/auth/login.page').then(m => m.LoginPage),
  },
  {
    path: 'auth/callback',
    title: 'Вхід — SubTracker',
    loadComponent: () => import('./features/auth/callback.page').then(m => m.CallbackPage),
  },
  {
    path: 'subscriptions',
    canActivate: [authGuard],
    loadChildren: () => import('./features/subscriptions/subscriptions.routes').then(m => m.SUBSCRIPTION_ROUTES),
  },
  {
    path: 'calendar',
    title: 'Календар — SubTracker',
    canActivate: [authGuard],
    loadComponent: () => import('./features/calendar/calendar.page').then(m => m.CalendarPage),
  },
  {
    path: 'categories',
    title: 'Категорії — SubTracker',
    canActivate: [roleGuard('admin')],
    loadComponent: () => import('./features/categories/categories.page').then(m => m.CategoriesPage),
  },
  {
    path: 'forbidden',
    title: 'Доступ заборонено — SubTracker',
    loadComponent: () => import('./features/errors/error-pages').then(m => m.ForbiddenPage),
  },
  {
    path: 'not-found',
    title: 'Не знайдено — SubTracker',
    loadComponent: () => import('./features/errors/error-pages').then(m => m.NotFoundPage),
  },
  {
    path: '**',
    title: 'Не знайдено — SubTracker',
    loadComponent: () => import('./features/errors/error-pages').then(m => m.NotFoundPage),
  },
];
