import { KENDO_GRID, PageChangeEvent } from '@progress/kendo-angular-grid';//беру дані з щойно встановленого пакету
//KENDO_GRID  - масив усіх готових компонентів Kendo
import { SortDescriptor } from '@progress/kendo-data-query';

import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, map, of, startWith, switchMap } from 'rxjs';
import { CatalogApi } from '../../core/api/catalog-api';
import {
  CurrencyTotalsDto,
  PagedResponse,
  SortDir,
  SortField,
  SubscriptionDto,
  SubscriptionQuery,
  SubscriptionStatus,
} from '../../core/api/models';
import { ApiProblem, toProblem } from '../../core/api/problem';
import { SubscriptionsApi } from '../../core/api/subscriptions-api';
import { LoadState } from '../../shared/components/load-state';
import { StatusBadge } from '../../shared/components/status-badge';
import { DueSoonDirective } from '../../shared/directives/due-soon.directive';
import { BillingPeriodPipe } from '../../shared/pipes/billing-period.pipe';

/** Стан одного запиту: завантаження → дані або помилка. */
type ListState =
  | { kind: 'loading' }
  | { kind: 'error'; problem: ApiProblem }
  | { kind: 'ready'; page: PagedResponse<SubscriptionDto> };

const DEFAULT_QUERY: SubscriptionQuery = {
  page: 1,
  pageSize: 10,
  status: null,
  categoryId: null,
  currency: null,
  search: '',
  sortBy: 'NextChargeDate',
  sortDir: 'Asc',
};

/**
 * Список підписок: фільтри, пошук, сортування, сторінки і підсумки на місяць/рік.
 * Ownership стану: параметри запиту й результат належать цій сторінці (feature-local signals),
 * а не глобальному сервісу — інші сторінки їх не потребують. Сервер лишається джерелом правди.
 */
const SORT_FIELDS: Record<string, SortField> = {
  name: 'Name',
  amount: 'Amount',
  nextChargeDate: 'NextChargeDate',
};


@Component({
  selector: 'app-subscription-list-page',
  imports: [RouterLink, DatePipe, CurrencyPipe, LoadState, StatusBadge, DueSoonDirective, BillingPeriodPipe,KENDO_GRID],
  templateUrl: './subscription-list.page.html',
})
  
export class SubscriptionListPage {
  private readonly api = inject(SubscriptionsApi);
  private readonly catalog = inject(CatalogApi);

  /** Параметри запиту (фільтри, сортування, сторінка) — єдине джерело для HTTP-запиту. */
  protected readonly query = signal<SubscriptionQuery>({ ...DEFAULT_QUERY });
  /** Лічильник для кнопки «Повторити»: зміна значення повторює той самий запит. */
  private readonly reloadTick = signal(0);
  private readonly request = computed(() => ({ query: this.query(), tick: this.reloadTick() }));

  protected readonly state = signal<ListState>({ kind: 'loading' });
  protected readonly page = computed(() => {
    const s = this.state();
    return s.kind === 'ready' ? s.page : null;
  });
  protected readonly problem = computed(() => {
    const s = this.state();
    return s.kind === 'error' ? s.problem : null;
  });
  protected readonly hasFilters = computed(() => {
    const q = this.query();
    return !!(q.status || q.categoryId || q.currency || q.search?.trim());
  });
  // Остання отримана сторінка Grid не очищується, поки йде новий запит 
private readonly lastPage = signal<PagedResponse<SubscriptionDto> | null>(null);

protected readonly gridData = computed(() => ({
  data: this.lastPage()?.items ?? [],
  total: this.lastPage()?.totalCount ?? 0,
}));

protected readonly skip = computed(() => (this.query().page - 1) * this.query().pageSize);

protected readonly sort = computed<SortDescriptor[]>(() => {
  const q = this.query();
  const field = Object.keys(SORT_FIELDS).find(f => SORT_FIELDS[f] === q.sortBy) ?? 'nextChargeDate';
  return [{ field, dir: q.sortDir === 'Asc' ? 'asc' : 'desc' }];
});

protected onPageChange(e: PageChangeEvent): void {
  this.query.update(q => ({ ...q, page: e.skip / e.take + 1, pageSize: e.take }));
}

protected onSortChange(sort: SortDescriptor[]): void {
  const s = sort[0];
  if (!s?.dir || !SORT_FIELDS[s.field]) return;
  this.setFilter({ sortBy: SORT_FIELDS[s.field], sortDir: s.dir === 'asc' ? 'Asc' : 'Desc' });
}

  /** Довідник категорій для фільтра (пов'язана сутність). Помилка довідника не ламає сторінку. */
  protected readonly categories = toSignal(this.catalog.categories().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly totals = toSignal(
    this.catalog.totals().pipe(catchError(() => of([] as CurrencyTotalsDto[]))),
    { initialValue: [] as CurrencyTotalsDto[] },
  );

  constructor() {
    // signal → Observable: debounceTime гасить «дріб'язкові» запити під час набору в полі пошуку,
    // switchMap скасовує попередній HTTP-запит, якщо параметри змінились до його завершення.
    toObservable(this.request)
      .pipe(
        debounceTime(250),
        switchMap(({ query }) =>
          this.api.list(query).pipe(
            map(page => ({ kind: 'ready', page }) as ListState),
            catchError((e: unknown) => of({ kind: 'error', problem: toProblem(e) } as ListState)),
            startWith({ kind: 'loading' } as ListState),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe(state => {
        this.state.set(state);
        if (state.kind === 'ready') this.lastPage.set(state.page);
      });
  }

  protected setFilter(patch: Partial<SubscriptionQuery>): void {
    this.query.update(q => ({ ...q, ...patch, page: 1 }));
  }

  protected onStatus(value: string): void {
    this.setFilter({ status: (value || null) as SubscriptionStatus | null });
  }

  protected onCategory(value: string): void {
    this.setFilter({ categoryId: value ? Number(value) : null });
  }

  protected onCurrency(value: string): void {
    this.setFilter({ currency: value || null });
  }

  protected onSearch(value: string): void {
    this.setFilter({ search: value });
  }

  protected onSort(value: string): void {
    const [sortBy, sortDir] = value.split(':') as [SortField, SortDir];
    this.setFilter({ sortBy, sortDir });
  }

  protected goToPage(page: number): void {
    this.query.update(q => ({ ...q, page }));
  }

  protected resetFilters(): void {
    this.query.set({ ...DEFAULT_QUERY });
  }

  protected reload(): void {
    this.reloadTick.update(n => n + 1);
  }
}
