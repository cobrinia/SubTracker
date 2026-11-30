import { Component, inject, signal, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CatalogApi } from '../../core/api/catalog-api';
import { CategoryDto } from '../../core/api/models';
import { ApiProblem, toProblem } from '../../core/api/problem';
import { Notifier } from '../../core/ui/notifier';
import { ConfirmDialog } from '../../shared/components/confirm-dialog';
import { LoadState } from '../../shared/components/load-state';

/**
 * Довідник категорій — розділ лише для ролі admin (roleGuard('admin') + пункт меню видно лише адміну).
 * Сервер так само дозволяє зміни тільки адміну (policy AdminOnly) і повертає 409,
 * якщо категорія з такою назвою вже є або в категорії є підписки.
 */
@Component({
  selector: 'app-categories-page',
  imports: [ReactiveFormsModule, LoadState, ConfirmDialog],
  template: `
    <header class="page-head"><h1>Категорії</h1></header>

    <form class="card inline-form" [formGroup]="createForm" (ngSubmit)="create()">
      <label for="new-name">Нова категорія</label>
      <input id="new-name" formControlName="name" placeholder="Наприклад, Ігри" />
      <button type="submit" class="btn btn-primary" [disabled]="saving()">Додати</button>
      @if (createForm.controls.name.touched && createForm.controls.name.invalid) {
        <small class="error">Від 2 до 50 символів.</small>
      }
    </form>

    <app-load-state [loading]="loading()" [error]="problem()" [empty]="items().length === 0" (retry)="load()">
      <table class="table">
        <thead><tr><th scope="col">Назва</th><th scope="col" class="num">Підписок</th><th scope="col"><span class="sr-only">Дії</span></th></tr></thead>
        <tbody>
          @for (c of items(); track c.id) {
            <tr>
              <td>
                @if (editingId() === c.id) {
                  <input [value]="c.name" (input)="editName.set($any($event.target).value)" (keydown.enter)="saveRename(c)" (keydown.escape)="editingId.set(null)" aria-label="Нова назва" />
                } @else {
                  {{ c.name }}
                }
              </td>
              <td class="num">{{ c.subscriptionCount }}</td>
              <td class="row-actions">
                @if (editingId() === c.id) {
                  <button type="button" class="btn" (click)="saveRename(c)">Зберегти</button>
                } @else {
                  <button type="button" class="btn" (click)="startRename(c)">Перейменувати</button>
                }
                <button type="button" class="btn btn-danger" (click)="askDelete(c)">Видалити</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </app-load-state>

    <app-confirm-dialog
      title="Видалити категорію?"
      [message]="'Категорію «' + (toDelete()?.name ?? '') + '» буде видалено. Якщо в ній є підписки, сервер відмовить (409).'"
      confirmText="Видалити"
      (confirmed)="delete()"
    />
  `,
})
export class CategoriesPage {
  private readonly api = inject(CatalogApi);
  private readonly notifier = inject(Notifier);
  private readonly confirm = viewChild.required(ConfirmDialog);

  protected readonly items = signal<CategoryDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly problem = signal<ApiProblem | null>(null);
  protected readonly saving = signal(false);
  protected readonly editingId = signal<number | null>(null);
  protected readonly toDelete = signal<CategoryDto | null>(null);
  protected readonly editName = signal('');

  protected readonly createForm = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(50)]],
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.problem.set(null);
    this.api.categories().subscribe({
      next: items => {
        this.items.set(items);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.problem.set(toProblem(e));
        this.loading.set(false);
      },
    });
  }

  protected create(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.api.createCategory(this.createForm.getRawValue().name.trim()).subscribe({
      next: c => {
        this.saving.set(false);
        this.createForm.reset();
        this.notifier.success(`Категорію «${c.name}» створено.`);
        this.load();
      },
      error: (e: unknown) => {
        this.saving.set(false);
        const p = toProblem(e);
        this.notifier.error(p.status === 409 ? 'Категорія з такою назвою вже існує.' : (p.detail ?? p.title));
      },
    });
  }

  protected startRename(c: CategoryDto): void {
    this.editName.set(c.name);
    this.editingId.set(c.id);
  }

  protected saveRename(c: CategoryDto): void {
    this.api.renameCategory(c.id, this.editName().trim()).subscribe({
      next: () => {
        this.editingId.set(null);
        this.notifier.success('Категорію перейменовано.');
        this.load();
      },
      error: (e: unknown) => {
        const p = toProblem(e);
        this.notifier.error(p.detail ?? p.title);
      },
    });
  }

  protected askDelete(c: CategoryDto): void {
    this.toDelete.set(c);
    this.confirm().open();
  }

  protected delete(): void {
    const c = this.toDelete();
    if (!c) return;
    this.api.deleteCategory(c.id).subscribe({
      next: () => {
        this.notifier.success(`Категорію «${c.name}» видалено.`);
        this.load();
      },
      error: (e: unknown) => {
        const p = toProblem(e);
        if (p.status === 409) this.notifier.error(`Не можна видалити: у категорії «${c.name}» є підписки.`);
        else if (p.status === 404) {
          this.notifier.error('Категорію вже видалено.');
          this.load();
        } else this.notifier.error(p.detail ?? p.title);
      },
    });
  }
}
