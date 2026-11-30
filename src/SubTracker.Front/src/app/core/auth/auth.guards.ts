import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Functional guard: пускає на маршрут лише користувача, що увійшов.
 * Інакше — UrlTree на /login з адресою повернення.
 * Guard керує лише навігацією в браузері; захист даних забезпечує сервер (401/403).
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.isAuthenticated()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
};

/** Фабрика guard для ролі: roleGuard('admin'). Не той користувач — сторінка «Доступ заборонено». */
export function roleGuard(role: string): CanActivateFn {
  return (_route, state) => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
    }
    return auth.hasRole(role) ? true : router.createUrlTree(['/forbidden']);
  };
}
