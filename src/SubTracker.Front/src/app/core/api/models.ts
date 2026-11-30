// Контракти API з ЛР № 3 (SubTracker.Api, /api/v1). Імена полів — як у JSON (camelCase), enum-и — рядки.

export type SubscriptionStatus = 'Active' | 'Paused' | 'Cancelled';
export type BillingPeriod = 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly';
export type PaymentMethodType = 'Card' | 'PayPal' | 'BankTransfer' | 'GooglePay' | 'ApplePay';
export type SortField = 'NextChargeDate' | 'Amount' | 'Name';
export type SortDir = 'Asc' | 'Desc';

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
}

export interface SubscriptionDto {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  paymentMethodId: number;
  paymentMethodTitle: string;
  ownerId: number;
  ownerName: string;
  amount: number;
  currency: string;
  period: BillingPeriod;
  nextChargeDate: string; // yyyy-MM-dd
  endDate: string | null;
  trialEndDate: string | null;
  status: SubscriptionStatus;
  remindDaysBefore: number;
}

export interface SubscriptionMemberDto {
  userId: number;
  userName: string;
  sharePercent: number;
}

export interface SubscriptionDetailsDto {
  subscription: SubscriptionDto;
  monthlyAmount: number;
  yearlyAmount: number;
  members: SubscriptionMemberDto[];
}

/** Тіло POST і PUT /subscriptions — однакові поля. */
export interface SaveSubscriptionDto {
  name: string;
  categoryId: number;
  paymentMethodId: number;
  amount: number;
  currency: string;
  period: BillingPeriod;
  nextChargeDate: string;
  endDate: string | null;
  trialEndDate: string | null;
  remindDaysBefore: number;
}

export interface SubscriptionQuery {
  page: number;
  pageSize: number;
  status?: SubscriptionStatus | null;
  categoryId?: number | null;
  currency?: string | null;
  search?: string | null;
  sortBy: SortField;
  sortDir: SortDir;
}

export interface PaymentDto {
  id: number;
  subscriptionId: number;
  paymentMethodId: number;
  chargedAt: string;
  amount: number;
  currency: string;
  status: 'Succeeded' | 'Failed' | 'Refunded';
}

export interface CategoryDto {
  id: number;
  name: string;
  subscriptionCount: number;
}

export interface PaymentMethodDto {
  id: number;
  type: PaymentMethodType;
  title: string;
  last4: string | null;
  expiryDate: string | null;
  lastUsedAt: string | null;
}

export interface UpcomingChargeDto {
  date: string;
  subscriptionId: number;
  subscriptionName: string;
  paymentMethodTitle: string;
  amount: number;
  currency: string;
  isReminderDue: boolean;
}

export interface CategoryTotalDto {
  categoryName: string;
  activeCount: number;
  monthlyTotal: number;
  yearlyTotal: number;
}

export interface CurrencyTotalsDto {
  currency: string;
  activeCount: number;
  monthlyTotal: number;
  yearlyTotal: number;
  byCategory: CategoryTotalDto[];
}

export interface MeDto {
  id: number;
  name: string;
  email: string;
  externalId: string | null;
  roles: string[];
}
