import { CurrencyPipe, DatePipe, PercentPipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { CatalogApi } from '../../core/api/catalog-api';
import { PaymentDto, SubscriptionDetailsDto, SubscriptionStatus } from '../../core/api/models';
import { ApiProblem, toProblem } from '../../core/api/problem';
import { SubscriptionsApi } from '../../core/api/subscriptions-api';
import { Notifier } from '../../core/ui/notifier';
import { ConfirmDialog } from '../../shared/components/confirm-dialog';
import { LoadState } from '../../shared/components/load-state';
import { StatusBadge } from '../../shared/components/status-badge';
import { DueSoonDirective } from '../../shared/directives/due-soon.directive';
import { BillingPeriodPipe } from '../../shared/pipes/billing-period.pipe';

type PaymentsState = { loading: boolean; items: PaymentDto[]; problem: ApiProblem | null };

/**
 * Деталі підписки. Дані приходять від resolver як input `details` (withComponentInputBinding),
 * тому сторінка не показує «порожній» стан до завантаження.
 * Дії: змінити статус (PATCH), провести списання (POST /charges), видалити (DELETE з підтвердженням).
 */
@Component({
  selector: 'app-subscription-details-page',
  imports: [
    RouterLink, DatePipe, CurrencyPipe, PercentPipe,
    StatusBadge, LoadState, ConfirmDialog, DueSoonDirective, BillingPeriodPipe,
  ],
  templateUrl: './subscription-details.page.html',
})
export class SubscriptionDetailsPage {
  private readonly api = inject(SubscriptionsApi);
  private readonly router = inject(Router);
  private readonly notifier = inject(Notifier);
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogApi);

  readonly details = input.required<SubscriptionDetailsDto>();

  /** Локальна копія, яку оновлюємо після PATCH; скидається, коли resolver дає нові дані. */
  protected readonly current = linkedSignal(() => this.details());
  protected readonly s = computed(() => this.current().subscription);
  protected readonly busy = signal(false);
  private readonly paymentsTick = signal(0);

  /** Профіль поточного користувача з БД (/me): його id порівнюємо з ownerId підписки. */
  private readonly me = toSignal(this.catalog.me().pipe(catchError(() => of(null))), { initialValue: null });

  /** Кнопки змін показуємо лише власнику або admin; сервер однаково перевіряє права (403). */
  protected readonly canEdit = computed(() => this.auth.isAdmin() || this.me()?.id === this.s().ownerId);

  protected readonly payments = toSignal(
    toObservable(computed(() => ({ id: this.s().id, tick: this.paymentsTick() }))).pipe(
      switchMap(({ id }) =>
        this.api.payments(id, 1, 5).pipe(
          map(p => ({ loading: false, items: p.items, problem: null }) as PaymentsState),
          catchError((e: unknown) => of({ loading: false, items: [], problem: toProblem(e) } as PaymentsState)),
          startWith({ loading: true, items: [], problem: null } as PaymentsState),
        ),
      ),
    ),
    { initialValue: { loading: true, items: [], problem: null } as PaymentsState },
  );

  protected changeStatus(status: SubscriptionStatus): void {
    this.busy.set(true);
    this.api.changeStatus(this.s().id, status).subscribe({
      next: () => {
        this.busy.set(false);
        this.current.update(d => ({ ...d, subscription: { ...d.subscription, status } }));
        this.notifier.success(`Статус змінено: ${status === 'Active' ? 'активна' : status === 'Paused' ? 'призупинена' : 'скасована'}.`);
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected charge(): void {
    this.busy.set(true);
    this.api.charge(this.s().id).subscribe({
      next: payment => {
        this.busy.set(false);
        this.notifier.success(`Списано ${payment.amount} ${payment.currency}. Дату наступного списання перенесено.`);
        // Дата наступного списання змінилась на сервері — перечитуємо підписку.
        this.api.get(this.s().id).subscribe(d => this.current.set(d));
        this.paymentsTick.update(n => n + 1);
      },
      error: (e: unknown) => this.fail(e),
    });
  }

  protected remove(): void {
    this.busy.set(true);
    const { id, name } = this.s();
    this.api.delete(id).subscribe({
      next: () => {
        this.notifier.success(`Підписку «${name}» видалено.`);
        void this.router.navigate(['/subscriptions']);
      },
      error: (e: unknown) => {
        const p = toProblem(e);
        if (p.status === 404) {
          // Хтось уже видалив запис: стан сервера такий самий, як після успішного DELETE.
          this.notifier.error('Підписку вже видалено.');
          void this.router.navigate(['/subscriptions']);
          return;
        }
        this.fail(e);
      },
    });
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    const p = toProblem(e);
    this.notifier.error(p.detail ?? p.title);
  }
}
