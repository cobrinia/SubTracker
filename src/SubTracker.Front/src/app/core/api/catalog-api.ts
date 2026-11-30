import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CategoryDto, CurrencyTotalsDto, MeDto, PaymentMethodDto, UpcomingChargeDto } from './models';

/** Довідники і звіти: категорії, способи оплати, календар списань, підсумки, профіль. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  categories(): Observable<CategoryDto[]> {
    return this.http.get<CategoryDto[]>(`${this.base}/categories`);
  }

  createCategory(name: string): Observable<CategoryDto> {
    return this.http.post<CategoryDto>(`${this.base}/categories`, { name });
  }

  renameCategory(id: number, name: string): Observable<void> {
    return this.http.put<void>(`${this.base}/categories/${id}`, { name });
  }

  deleteCategory(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/categories/${id}`);
  }

  paymentMethods(): Observable<PaymentMethodDto[]> {
    return this.http.get<PaymentMethodDto[]>(`${this.base}/payment-methods`);
  }

  calendar(): Observable<UpcomingChargeDto[]> {
    return this.http.get<UpcomingChargeDto[]>(`${this.base}/reports/calendar`);
  }

  totals(): Observable<CurrencyTotalsDto[]> {
    return this.http.get<CurrencyTotalsDto[]>(`${this.base}/reports/totals`);
  }

  me(): Observable<MeDto> {
    return this.http.get<MeDto>(`${this.base}/me`);
  }
}
