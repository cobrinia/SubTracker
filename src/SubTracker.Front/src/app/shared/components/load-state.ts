import { Component, input, output } from '@angular/core';
import { ApiProblem } from '../../core/api/problem';

/**
 * Перевикористовуваний компонент станів завантаження: loading / error (+ «Повторити») / empty / content.
 * Вміст показується через content projection (<ng-content>), лише коли дані готові й не порожні.
 *
 * <app-load-state [loading]="…" [error]="…" [empty]="items.length === 0" (retry)="reload()">…</app-load-state>
 */
@Component({
  selector: 'app-load-state',
  template: `
    @if (loading()) {
      <div class="state" role="status" aria-live="polite"><span class="spinner" aria-hidden="true"></span> Завантаження…</div>
    } @else if (error(); as e) {
      <div class="state state-error" role="alert">
        <strong>{{ e.title }}</strong>
        @if (e.detail && e.detail !== e.title) { <p>{{ e.detail }}</p> }
        <button type="button" class="btn" (click)="retry.emit()">Повторити</button>
      </div>
    } @else if (empty()) {
      <div class="state state-empty">{{ emptyText() }}</div>
    } @else {
      <ng-content />
    }
  `,
  styles: `
    .state { padding: 24px; border: 1px dashed var(--border); border-radius: 12px; text-align: center; color: var(--text-2); }
    .state-error { border-style: solid; border-color: var(--err-fg); background: var(--err-bg); color: var(--err-fg); }
    .state-error p { margin: 6px 0 12px; }
    .spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid currentColor; border-right-color: transparent; border-radius: 50%; animation: spin .8s linear infinite; vertical-align: -2px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class LoadState {
  readonly loading = input(false);
  readonly error = input<ApiProblem | null>(null);
  readonly empty = input(false);
  readonly emptyText = input('Нічого не знайдено.');
  readonly retry = output<void>();
}
