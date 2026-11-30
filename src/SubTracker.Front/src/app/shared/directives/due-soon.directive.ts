import { Directive, computed, input } from '@angular/core';

/** Кількість цілих днів від сьогодні до дати yyyy-MM-dd (за місцевим часом). */
export function daysUntil(isoDate: string, today: Date = new Date()): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  const target = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

/**
 * Атрибутна директива: підсвічує елемент, якщо до списання лишилось не більше remindDays днів
 * (нагадування з варіанта 10), і додає підказку для мишки та скрінрідера.
 * <td [appDueSoon]="s.nextChargeDate" [remindDays]="s.remindDaysBefore">…</td>
 */
@Directive({
  selector: '[appDueSoon]',
  host: {
    '[class.due-soon]': 'isDueSoon()',
    '[class.overdue]': 'days() < 0',
    '[attr.title]': 'hint()',
  },
})
export class DueSoonDirective {
  readonly appDueSoon = input.required<string | null>();
  readonly remindDays = input(3);
  readonly active = input(true);

  protected readonly days = computed(() => {
    const date = this.appDueSoon();
    return date ? daysUntil(date) : Number.POSITIVE_INFINITY;
  });

  protected readonly isDueSoon = computed(() => this.active() && this.days() >= 0 && this.days() <= this.remindDays());

  protected readonly hint = computed(() => {
    if (!this.active()) return null;
    const d = this.days();
    if (d < 0) return 'Дата списання вже минула';
    if (d === 0) return 'Списання сьогодні';
    return this.isDueSoon() ? `Списання через ${d} дн.` : null;
  });
}
