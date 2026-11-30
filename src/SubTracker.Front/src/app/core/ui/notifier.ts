import { Injectable, signal } from '@angular/core';

export interface Notice {
  id: number;
  kind: 'success' | 'error';
  text: string;
}

/**
 * Короткі повідомлення про результат дії (success state): «Підписку створено», «Не вдалося видалити».
 * Стан належить core-сервісу, бо повідомлення має пережити перехід на іншу сторінку.
 */
@Injectable({ providedIn: 'root' })
export class Notifier {
  private nextId = 1;
  readonly notices = signal<Notice[]>([]);

  success(text: string): void {
    this.push('success', text);
  }

  error(text: string): void {
    this.push('error', text);
  }

  dismiss(id: number): void {
    this.notices.update(list => list.filter(n => n.id !== id));
  }

  private push(kind: Notice['kind'], text: string): void {
    const notice: Notice = { id: this.nextId++, kind, text };
    this.notices.update(list => [...list, notice]);
    setTimeout(() => this.dismiss(notice.id), 5000);
  }
}
