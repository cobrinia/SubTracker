import { Component, ElementRef, input, output, viewChild } from '@angular/core';

/**
 * Перевикористовуваний діалог підтвердження на основі нативного <dialog>:
 * фокус переходить у діалог, Esc закриває його, решта сторінки недоступна, поки він відкритий.
 *
 * <app-confirm-dialog #confirm title="Видалити?" confirmText="Видалити" (confirmed)="delete()" />
 * confirm.open()
 */
@Component({
  selector: 'app-confirm-dialog',
  template: `
    <dialog #dialog aria-labelledby="confirm-title" (close)="onClose()">
      <h2 id="confirm-title">{{ title() }}</h2>
      <p>{{ message() }}</p>
      <div class="actions">
        <button type="button" class="btn" (click)="dialog.close('cancel')" autofocus>Скасувати</button>
        <button type="button" class="btn" [class.btn-danger]="danger()" (click)="dialog.close('ok')">{{ confirmText() }}</button>
      </div>
    </dialog>
  `,
  styles: `
    dialog { border: 1px solid var(--border); border-radius: 12px; padding: 20px 24px; max-width: min(420px, 92vw); background: var(--surface); color: var(--text); }
    dialog::backdrop { background: rgb(0 0 0 / 0.4); }
    h2 { margin: 0 0 8px; font-size: 1.15rem; }
    .actions { display: flex; gap: 8px; justify-content: flex-end; margin-top: 16px; }
  `,
})
export class ConfirmDialog {
  readonly title = input('Підтвердіть дію');
  readonly message = input('');
  readonly confirmText = input('Так');
  readonly danger = input(true);
  readonly confirmed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.returnValue = '';
    this.dialog().nativeElement.showModal();
  }

  protected onClose(): void {
    if (this.dialog().nativeElement.returnValue === 'ok') this.confirmed.emit();
  }
}
