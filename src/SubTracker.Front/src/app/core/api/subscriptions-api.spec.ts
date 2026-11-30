import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SubscriptionsApi } from './subscriptions-api';
import { toProblem } from './problem';

/** Тест сервісу/HTTP: правильні URL, метод, параметри запиту і тіло; розбір ProblemDetails. */
describe('SubscriptionsApi', () => {
  let api: SubscriptionsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(SubscriptionsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('list() sends filters, sorting and paging as query parameters', () => {
    let total = 0;
    api
      .list({ page: 2, pageSize: 10, status: 'Active', categoryId: 3, currency: 'UAH', search: ' net ', sortBy: 'Amount', sortDir: 'Desc' })
      .subscribe(p => (total = p.totalCount));

    const req = http.expectOne(r => r.url === '/api/v1/subscriptions');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('status')).toBe('Active');
    expect(req.request.params.get('categoryId')).toBe('3');
    expect(req.request.params.get('search')).toBe('net');
    expect(req.request.params.get('sortBy')).toBe('Amount');
    req.flush({ items: [], page: 2, pageSize: 10, totalCount: 11, totalPages: 2, hasPrevious: true, hasNext: false });

    expect(total).toBe(11);
  });

  it('list() omits empty filters', () => {
    api.list({ page: 1, pageSize: 10, status: null, categoryId: null, currency: null, search: '', sortBy: 'Name', sortDir: 'Asc' }).subscribe();
    const req = http.expectOne(r => r.url === '/api/v1/subscriptions');
    expect(req.request.params.has('status')).toBe(false);
    expect(req.request.params.has('search')).toBe(false);
    req.flush({ items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: false, hasNext: false });
  });

  it('delete() sends DELETE and a 409 response becomes an ApiProblem with detail', () => {
    let status = 0;
    let detail: string | null = null;
    api.delete(7).subscribe({
      error: e => {
        const p = toProblem(e);
        status = p.status;
        detail = p.detail;
      },
    });

    const req = http.expectOne('/api/v1/subscriptions/7');
    expect(req.request.method).toBe('DELETE');
    req.flush({ title: 'Конфлікт', status: 409, detail: 'Підписку вже скасовано.' }, { status: 409, statusText: 'Conflict' });

    expect(status).toBe(409);
    expect(detail).toBe('Підписку вже скасовано.');
  });
});
