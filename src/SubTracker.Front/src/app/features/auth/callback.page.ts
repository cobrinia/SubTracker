import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

/** Адреса повернення з Keycloak (redirect_uri): обмінює код авторизації на токен. */
@Component({
  selector: 'app-callback-page',
  imports: [RouterLink],
  template: `
    <section class="card narrow">
      @if (error(); as e) {
        <h1>Не вдалося увійти</h1>
        <p class="alert alert-error" role="alert">{{ e }}</p>
        <a routerLink="/login" class="btn">Спробувати ще раз</a>
      } @else {
        <p role="status">Завершення входу…</p>
      }
    </section>
  `,
})
export class CallbackPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly code = input<string>();
  readonly state = input<string>();
  readonly error_description = input<string>();
  protected readonly error = signal<string | null>(null);

  async ngOnInit(): Promise<void> {
    const code = this.code();
    const state = this.state();
    if (!code || !state) {
      this.error.set(this.error_description() ?? 'Keycloak не повернув код авторизації.');
      return;
    }
    try {
      const returnUrl = await this.auth.completeLogin(code, state);
      await this.router.navigateByUrl(returnUrl, { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Помилка обміну коду на токен.');
    }
  }
}
