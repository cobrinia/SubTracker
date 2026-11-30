import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/** Сторінка входу: пояснює, що вхід відбувається на сторінці Keycloak, і запускає потік PKCE. */
@Component({
  selector: 'app-login-page',
  template: `
    <section class="card narrow">
      <h1>Вхід до SubTracker</h1>
      @if (expired()) {
        <p class="alert alert-warn" role="status">Сеанс завершився. Увійдіть знову.</p>
      }
      <p>Вхід виконується через Keycloak (OpenID Connect, Authorization Code + PKCE). Пароль вводиться лише на сторінці Keycloak — застосунок його не бачить.</p>
      <button type="button" class="btn btn-primary" (click)="login()" [disabled]="redirecting()">
        {{ redirecting() ? 'Перехід до Keycloak…' : 'Увійти через Keycloak' }}
      </button>
      <p class="hint">Тестові користувачі: oleksandr, maria (роль user), admin (ролі admin і user).</p>
    </section>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query-параметри маршруту приходять як inputs (withComponentInputBinding). */
  readonly returnUrl = input<string>('/subscriptions');
  readonly expired = input<string | undefined>();
  protected readonly redirecting = signal(false);

  constructor() {
    if (this.auth.isAuthenticated()) void this.router.navigateByUrl('/subscriptions');
  }

  protected async login(): Promise<void> {
    this.redirecting.set(true);
    await this.auth.login(this.returnUrl() || '/subscriptions');
  }
}
