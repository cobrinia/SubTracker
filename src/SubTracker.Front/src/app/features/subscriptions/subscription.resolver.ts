import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { SubscriptionDetailsDto } from '../../core/api/models';
import { SubscriptionsApi } from '../../core/api/subscriptions-api';

/**
 * Resolver для /subscriptions/:id і /subscriptions/:id/edit: завантажує підписку ДО показу сторінки,
 * тож сторінка деталей і форма редагування одразу мають дані.
 * Некоректний id або 404 → сторінка «не знайдено», 403 (чужа підписка) → «доступ заборонено».
 */
export const subscriptionResolver: ResolveFn<SubscriptionDetailsDto> = route => {
  const router = inject(Router);
  const id = Number(route.paramMap.get('id'));
  if (!Number.isInteger(id) || id <= 0) {
    return new RedirectCommand(router.parseUrl('/not-found'), { skipLocationChange: true });
  }

  return inject(SubscriptionsApi)
    .get(id)
    .pipe(
      catchError((error: unknown) => {
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        if (status === 403) return of(new RedirectCommand(router.parseUrl('/forbidden'), { skipLocationChange: true }));
        if (status === 404) return of(new RedirectCommand(router.parseUrl('/not-found'), { skipLocationChange: true }));
        throw error; // 401 обробить interceptor, інші помилки — глобальний обробник
      }),
    );
};
