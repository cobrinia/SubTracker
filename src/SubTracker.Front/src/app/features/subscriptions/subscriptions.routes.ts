import { Routes } from '@angular/router';
import { authGuard } from '../../core/auth/auth.guards';
import { subscriptionResolver } from './subscription.resolver';

/**
 * Маршрути feature «Підписки». Файл завантажується ліниво (loadChildren в app.routes.ts),
 * а кожна сторінка — ще й окремим chunk через loadComponent.
 * Порядок важливий: 'new' стоїть перед ':id', інакше «new» сприйметься як id.
 */
export const SUBSCRIPTION_ROUTES: Routes = [
  {
    path: '',
    title: 'Підписки — SubTracker',
    loadComponent: () => import('./subscription-list.page').then(m => m.SubscriptionListPage),
  },
  {
    path: 'new',
    title: 'Нова підписка — SubTracker',
    canActivate: [authGuard],
    loadComponent: () => import('./subscription-form.page').then(m => m.SubscriptionFormPage),
  },
  {
    path: ':id',
    title: 'Підписка — SubTracker',
    resolve: { details: subscriptionResolver },
    loadComponent: () => import('./subscription-details.page').then(m => m.SubscriptionDetailsPage),
  },
  {
    path: ':id/edit',
    title: 'Редагування — SubTracker',
    canActivate: [authGuard],
    resolve: { details: subscriptionResolver },
    loadComponent: () => import('./subscription-form.page').then(m => m.SubscriptionFormPage),
  },
];
