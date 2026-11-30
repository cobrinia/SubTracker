import { Component, computed, input } from '@angular/core';
import { SubscriptionStatus } from '../../core/api/models';

const TEXT: Record<SubscriptionStatus, string> = {
  Active: 'Активна',
  Paused: 'Призупинена',
  Cancelled: 'Скасована',
};

/** Перевикористовуваний компонент: кольоровий бейдж статусу підписки (у списку, деталях, календарі). */
@Component({
  selector: 'app-status-badge',
  template: `<span [class]="'badge badge-' + status().toLowerCase()">{{ text() }}</span>`,
  styles: `
    .badge { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 0.8rem; font-weight: 600; white-space: nowrap; }
    .badge-active { background: var(--ok-bg); color: var(--ok-fg); }
    .badge-paused { background: var(--warn-bg); color: var(--warn-fg); }
    .badge-cancelled { background: var(--muted-bg); color: var(--muted-fg); }
  `,
})
export class StatusBadge {
  readonly status = input.required<SubscriptionStatus>();
  protected readonly text = computed(() => TEXT[this.status()] ?? this.status());
}
