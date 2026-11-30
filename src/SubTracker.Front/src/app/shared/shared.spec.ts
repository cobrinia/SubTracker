import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DueSoonDirective, daysUntil } from './directives/due-soon.directive';
import { BillingPeriodPipe } from './pipes/billing-period.pipe';

/** Тест pipe і directive. */
describe('BillingPeriodPipe', () => {
  const pipe = new BillingPeriodPipe();

  it('translates billing periods', () => {
    expect(pipe.transform('Monthly')).toBe('щомісяця');
    expect(pipe.transform('Yearly')).toBe('щороку');
  });

  it('shows a dash for empty values and keeps unknown codes', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform('Daily')).toBe('Daily');
  });
});

@Component({
  imports: [DueSoonDirective],
  template: `<span [appDueSoon]="date()" [remindDays]="3">x</span>`,
})
class Host {
  readonly date = signal<string | null>(null);
}

function isoInDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

describe('DueSoonDirective', () => {
  it('counts whole days until a date', () => {
    expect(daysUntil('2026-12-05', new Date(2026, 11, 1, 18, 30))).toBe(4);
  });

  it('highlights a charge within remindDays and not a distant one', async () => {
    const fixture = TestBed.createComponent(Host);
    const span = () => fixture.nativeElement.querySelector('span') as HTMLElement;

    fixture.componentInstance.date.set(isoInDays(2));
    await fixture.whenStable();
    expect(span().classList.contains('due-soon')).toBe(true);
    expect(span().getAttribute('title')).toBe('Списання через 2 дн.');

    fixture.componentInstance.date.set(isoInDays(20));
    await fixture.whenStable();
    expect(span().classList.contains('due-soon')).toBe(false);
  });
});
