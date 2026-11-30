import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, of } from 'rxjs';
import { CatalogApi } from '../../core/api/catalog-api';
import { SubscriptionDetailsDto } from '../../core/api/models';
import { toProblem } from '../../core/api/problem';
import { SubscriptionsApi } from '../../core/api/subscriptions-api';
import { Notifier } from '../../core/ui/notifier';
import {
  SubscriptionForm,
  applyServerErrors,
  buildSubscriptionForm,
  controlMessage,
  toFormValue,
  toSaveDto,
} from './subscription-form';

/**
 * Одна сторінка для створення (/subscriptions/new → POST) і редагування (/subscriptions/:id/edit → PUT).
 * У режимі редагування resolver передає input `details`, і форма заповнюється наявними значеннями.
 */
@Component({
  selector: 'app-subscription-form-page',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './subscription-form.page.html',
})
export class SubscriptionFormPage {
  private readonly api = inject(SubscriptionsApi);
  private readonly catalog = inject(CatalogApi);
  private readonly router = inject(Router);
  private readonly notifier = inject(Notifier);

  readonly details = input<SubscriptionDetailsDto | undefined>();
  protected readonly isEdit = computed(() => !!this.details());

  readonly subscriptionForm = buildSubscriptionForm(inject(NonNullableFormBuilder));
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly message = controlMessage;

  /** Пов'язані сутності для випадаючих списків. */
  protected readonly categories = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly paymentMethods = toSignal(this.catalog.paymentMethods().pipe(catchError(() => of([]))), {
    initialValue: [],
  });

  constructor() {
    // effect синхронізує форму з input, який задає resolver (prefill у режимі редагування).
    effect(() => {
      const d = this.details();
      if (d) this.subscriptionForm.reset(toFormValue(d.subscription));
    });
  }

  protected show(name: keyof SubscriptionForm['controls']): string | null {
    const c = this.subscriptionForm.controls[name];
    return c.touched || c.dirty ? this.message(c) : null;
  }

  protected submit(): void {
    this.formError.set(null);
    if (this.subscriptionForm.invalid) {
      this.subscriptionForm.markAllAsTouched();
      this.formError.set('Виправте позначені поля.');
      return;
    }

    this.saving.set(true);
    const dto = toSaveDto(this.subscriptionForm);
    const d = this.details();
    const request$: Observable<unknown> = d ? this.api.update(d.subscription.id, dto) : this.api.create(dto);

    request$.subscribe({
      next: (created: unknown) => {
        this.saving.set(false);
        const id = d ? d.subscription.id : (created as { id: number }).id;
        this.notifier.success(d ? 'Зміни збережено.' : 'Підписку створено.');
        void this.router.navigate(['/subscriptions', id]);
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.subscriptionForm, toProblem(e)));
      },
    });
  }
}
