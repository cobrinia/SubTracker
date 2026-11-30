import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { authGuard, roleGuard } from './auth.guards';
import { AuthService } from './auth.service';

/** Тест guard: неавтентифікований → /login з returnUrl; без ролі admin → /forbidden. */
describe('auth guards', () => {
  function setup(authenticated: boolean, roles: string[]) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { isAuthenticated: () => authenticated, hasRole: (r: string) => authenticated && roles.includes(r) },
        },
      ],
    });
  }

  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/subscriptions/new' } as RouterStateSnapshot;

  it('authGuard redirects an anonymous user to /login with returnUrl', () => {
    setup(false, []);
    const result = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(result).toBeInstanceOf(UrlTree);
    expect(String(result)).toBe('/login?returnUrl=%2Fsubscriptions%2Fnew');
  });

  it('authGuard lets an authenticated user through', () => {
    setup(true, ['user']);
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(true);
  });

  it('roleGuard("admin") sends a regular user to /forbidden', () => {
    setup(true, ['user']);
    const result = TestBed.runInInjectionContext(() => roleGuard('admin')(route, state));
    expect(String(result)).toBe('/forbidden');
  });

  it('roleGuard("admin") lets an admin through', () => {
    setup(true, ['admin', 'user']);
    expect(TestBed.runInInjectionContext(() => roleGuard('admin')(route, state))).toBe(true);
  });
});
