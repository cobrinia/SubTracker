import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SubscriptionFormPage } from './subscription-form.page';
import { applyServerErrors } from './subscription-form';

/** Тест компонента з формою: клієнтська валідація і розкладання серверних помилок по полях. */
describe('SubscriptionFormPage', () => {
  function create() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    return TestBed.createComponent(SubscriptionFormPage).componentInstance;
  }

  it('is invalid while required fields are empty', () => {
    const form = create().subscriptionForm;
    form.controls.name.setValue('');
    expect(form.invalid).toBe(true);
    expect(form.controls.name.hasError('required')).toBe(true);
  });

  it('rejects a negative amount and a lowercase currency', () => {
    const form = create().subscriptionForm;
    form.controls.amount.setValue(-5);
    form.controls.currency.setValue('uah');
    expect(form.controls.amount.hasError('min')).toBe(true);
    expect(form.controls.currency.hasError('pattern')).toBe(true);
  });

  it('flags an end date before the next charge date', () => {
    const form = create().subscriptionForm;
    form.controls.nextChargeDate.setValue('2026-12-10');
    form.controls.endDate.setValue('2026-12-01');
    expect(form.hasError('endBeforeNext')).toBe(true);
  });

  it('becomes valid with correct values', () => {
    const form = create().subscriptionForm;
    form.setValue({
      name: 'Spotify Family', categoryId: 2, paymentMethodId: 1, amount: 269, currency: 'UAH', period: 'Monthly',
      nextChargeDate: '2026-12-10', endDate: '', trialEndDate: '', remindDaysBefore: 3,
    });
    expect(form.valid).toBe(true);
  });

  it('maps server validation errors (400) and a 409 conflict onto the name field', () => {
    const form = create().subscriptionForm;
    const message = applyServerErrors(form, {
      status: 400, title: 'Validation', detail: null,
      fieldErrors: { Name: ['Назва має містити від 2 до 100 символів.'], Amount: ['Сума має бути від 0.01.'] },
    });
    expect(form.controls.name.getError('server')).toBe('Назва має містити від 2 до 100 символів.');
    expect(form.controls.amount.getError('server')).toBe('Сума має бути від 0.01.');
    expect(message).toContain('виправте');

    applyServerErrors(form, { status: 409, title: 'Conflict', detail: 'Підписка «X» уже існує.', fieldErrors: {} });
    expect(form.controls.name.getError('server')).toBe('Підписка «X» уже існує.');
  });
});
