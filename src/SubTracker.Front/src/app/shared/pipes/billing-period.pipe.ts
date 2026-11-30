import { Pipe, PipeTransform } from '@angular/core';
import { BillingPeriod } from '../../core/api/models';

const LABELS: Record<BillingPeriod, string> = {
  Weekly: 'щотижня',
  Monthly: 'щомісяця',
  Quarterly: 'щокварталу',
  Yearly: 'щороку',
};

/**
 * Власний pipe: перетворює код періодичності з API на зрозумілий текст.
 * Чистий (pure) pipe перераховується лише тоді, коли змінюється вхідне значення.
 * {{ s.period | billingPeriod }} → «щомісяця»
 */
@Pipe({ name: 'billingPeriod' })
export class BillingPeriodPipe implements PipeTransform {
  transform(value: BillingPeriod | string | null | undefined): string {
    if (!value) return '—';
    return LABELS[value as BillingPeriod] ?? value;
  }
}
