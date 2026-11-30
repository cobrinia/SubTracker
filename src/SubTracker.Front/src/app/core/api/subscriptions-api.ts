import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PagedResponse,
  PaymentDto,
  SaveSubscriptionDto,
  SubscriptionDetailsDto,
  SubscriptionDto,
  SubscriptionQuery,
  SubscriptionStatus,
} from './models';

/**
 * Доступ до ресурсу /subscriptions. Кожен метод повертає «холодний» Observable:
 * HTTP-запит виконується лише після subscribe (у компоненті або через AsyncPipe / toSignal).
 * Токен доступу додає authInterceptor, тому сервіс про автентифікацію нічого не знає.
 */
@Injectable({ providedIn: 'root' })
export class SubscriptionsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/subscriptions`;

  list(query: SubscriptionQuery): Observable<PagedResponse<SubscriptionDto>> {
    let params = new HttpParams()
      .set('page', query.page)
      .set('pageSize', query.pageSize)
      .set('sortBy', query.sortBy)
      .set('sortDir', query.sortDir);
    if (query.status) params = params.set('status', query.status);
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.currency) params = params.set('currency', query.currency);
    if (query.search?.trim()) params = params.set('search', query.search.trim());
    return this.http.get<PagedResponse<SubscriptionDto>>(this.url, { params });
  }

  get(id: number): Observable<SubscriptionDetailsDto> {
    return this.http.get<SubscriptionDetailsDto>(`${this.url}/${id}`);
  }

  create(dto: SaveSubscriptionDto): Observable<SubscriptionDto> {
    return this.http.post<SubscriptionDto>(this.url, dto);
  }

  update(id: number, dto: SaveSubscriptionDto): Observable<void> {
    return this.http.put<void>(`${this.url}/${id}`, dto);
  }

  changeStatus(id: number, status: SubscriptionStatus): Observable<void> {
    return this.http.patch<void>(`${this.url}/${id}/status`, { status });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  charge(id: number): Observable<PaymentDto> {
    return this.http.post<PaymentDto>(`${this.url}/${id}/charges`, null);
  }

  payments(id: number, page = 1, pageSize = 10): Observable<PagedResponse<PaymentDto>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResponse<PaymentDto>>(`${this.url}/${id}/payments`, { params });
  }
}
