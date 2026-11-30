import { AbstractControl, FormGroup, NonNullableFormBuilder, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { BillingPeriod, SaveSubscriptionDto, SubscriptionDto } from '../../core/api/models';
import { ApiProblem, fieldError } from '../../core/api/problem';

/** Сьогоднішня дата у форматі yyyy-MM-dd за місцевим часом. */
export function todayIso(now = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** Перехресна перевірка групи: дата завершення не раніше наступного списання. */
export const endAfterNextCharge: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const next = group.get('nextChargeDate')?.value as string | undefined;
  const end = group.get('endDate')?.value as string | undefined;
  return next && end && end < next ? { endBeforeNext: true } : null;
};

/**
 * Типізована Reactive Form підписки. Клієнтські правила дублюють серверні (DataAnnotations + FluentValidation),
 * щоб користувач бачив помилку одразу; остаточну перевірку однаково робить сервер.
 */
export function buildSubscriptionForm(fb: NonNullableFormBuilder) {
  return fb.group(
    {
      name: fb.control('', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]),
      categoryId: fb.control<number | null>(null, Validators.required),
      paymentMethodId: fb.control<number | null>(null, Validators.required),
      amount: fb.control<number | null>(null, [Validators.required, Validators.min(0.01), Validators.max(1_000_000)]),
      currency: fb.control('UAH', [Validators.required, Validators.pattern(/^[A-Z]{3}$/)]),
      period: fb.control<BillingPeriod>('Monthly', Validators.required),
      nextChargeDate: fb.control(todayIso(), Validators.required),
      endDate: fb.control(''),
      trialEndDate: fb.control(''),
      remindDaysBefore: fb.control(3, [Validators.required, Validators.min(0), Validators.max(30)]),
    },
    { validators: endAfterNextCharge },
  );
}

export type SubscriptionForm = ReturnType<typeof buildSubscriptionForm>;

export function toFormValue(s: SubscriptionDto): ReturnType<SubscriptionForm['getRawValue']> {
  return {
    name: s.name,
    categoryId: s.categoryId,
    paymentMethodId: s.paymentMethodId,
    amount: s.amount,
    currency: s.currency,
    period: s.period,
    nextChargeDate: s.nextChargeDate,
    endDate: s.endDate ?? '',
    trialEndDate: s.trialEndDate ?? '',
    remindDaysBefore: s.remindDaysBefore,
  };
}

export function toSaveDto(form: SubscriptionForm): SaveSubscriptionDto {
  const v = form.getRawValue();
  return {
    name: v.name.trim(),
    categoryId: v.categoryId ?? 0,
    paymentMethodId: v.paymentMethodId ?? 0,
    amount: Number(v.amount),
    currency: v.currency.trim().toUpperCase(),
    period: v.period,
    nextChargeDate: v.nextChargeDate,
    endDate: v.endDate || null,
    trialEndDate: v.trialEndDate || null,
    remindDaysBefore: Number(v.remindDaysBefore),
  };
}

/**
 * Server-side validation: розкладає помилки з ProblemDetails по полях форми (ключ { server: текст }).
 * Повертає текст для загального повідомлення над формою (409/422 або помилки без поля).
 */
export function applyServerErrors(form: FormGroup, problem: ApiProblem): string | null {
  let unmatched = false;
  for (const key of Object.keys(problem.fieldErrors)) {
    const name = Object.keys(form.controls).find(c => c.toLowerCase() === key.toLowerCase());
    const message = fieldError(problem, key);
    if (name && message) {
      const control = form.controls[name]!;
      control.setErrors({ ...(control.errors ?? {}), server: message });
      control.markAsTouched();
    } else {
      unmatched = true;
    }
  }

  if (problem.status === 409) {
    // Унікальність назви в межах власника — підсвічуємо саме поле назви.
    form.controls['name']?.setErrors({ server: problem.detail ?? problem.title });
    form.controls['name']?.markAsTouched();
  }

  if (problem.status === 400 && !unmatched && Object.keys(problem.fieldErrors).length > 0) {
    return 'Сервер відхилив дані: виправте позначені поля.';
  }
  return problem.detail ?? problem.title;
}

/** Текст першої помилки поля для показу під ним. */
export function controlMessage(control: AbstractControl | null): string | null {
  const e = control?.errors;
  if (!e) return null;
  if (e['server']) return String(e['server']);
  if (e['required']) return 'Обов’язкове поле.';
  if (e['minlength']) return `Щонайменше ${e['minlength'].requiredLength} символи.`;
  if (e['maxlength']) return `Не більше ${e['maxlength'].requiredLength} символів.`;
  if (e['min']) return `Не менше ${e['min'].min}.`;
  if (e['max']) return `Не більше ${e['max'].max}.`;
  if (e['pattern']) return 'Три великі латинські літери, наприклад UAH.';
  return 'Некоректне значення.';
}
