import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { KENDO_GRID, RowClassArgs } from '@progress/kendo-angular-grid';
import { SortDescriptor } from '@progress/kendo-data-query';
import { Observable, catchError, map, of, startWith } from 'rxjs';
import { CatalogApi } from '../../core/api/catalog-api';
import { UpcomingChargeDto } from '../../core/api/models';
import { ApiProblem, toProblem } from '../../core/api/problem';
import { LoadState } from '../../shared/components/load-state';
import { DueSoonDirective } from '../../shared/directives/due-soon.directive';

interface CalendarVm {
  loading: boolean;
  problem: ApiProblem | null;
  items: UpcomingChargeDto[];
}

/**
 * Календар майбутніх списань на 30 днів. Тут стан зібрано в Observable view-model
 * і показано через AsyncPipe: він сам підписується і відписується разом із компонентом.
 */
@Component({
  selector: 'app-calendar-page',
  imports: [AsyncPipe, DatePipe, CurrencyPipe, RouterLink, LoadState, DueSoonDirective],
  template: `
    <header class="page-head"><h1>Календар списань</h1><span class="muted">найближчі 30 днів</span></header>
    @if (vm$ | async; as vm) {
      <app-load-state [loading]="vm.loading" [error]="vm.problem" [empty]="vm.items.length === 0" emptyText="Найближчим часом списань немає." (retry)="reload()">
        <ul class="timeline">
          @for (c of vm.items; track c.subscriptionId + c.date) {
            <li [class.remind]="c.isReminderDue">
              <time [attr.datetime]="c.date" [appDueSoon]="c.date" [remindDays]="0">{{ c.date | date: 'EEE, d MMM' }}</time>
              <a [routerLink]="['/subscriptions', c.subscriptionId]">{{ c.subscriptionName }}</a>
              <span class="muted">{{ c.paymentMethodTitle }}</span>
              <strong class="num">{{ c.amount | currency: c.currency : 'symbol-narrow' : '1.2-2' }}</strong>
              @if (c.isReminderDue) { <span class="tag">нагадування</span> }
            </li>
          }
        </ul>
      </app-load-state>
    }
  `,
})
export class CalendarPage {
  private readonly api = inject(CatalogApi);
  protected vm$ = this.load();

  protected reload(): void {
    this.vm$ = this.load();
  }

  private load(): Observable<CalendarVm> {
    return this.api.calendar().pipe(
      map(items => ({ loading: false, problem: null, items })),
      catchError((e: unknown) => of({ loading: false, problem: toProblem(e), items: [] })),
      startWith({ loading: true, problem: null, items: [] }),
    );
  }
}
