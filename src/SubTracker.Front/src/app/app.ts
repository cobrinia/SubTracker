import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth/auth.service';
import { Notifier } from './core/ui/notifier';

/**
 * Оболонка застосунку: шапка з навігацією, місце для сторінок (router-outlet) і повідомлення.
 * Пункти меню залежать від ролі (admin бачить «Категорії») — це зручність, а не захист:
 * маршрут додатково закриває roleGuard, а дані — сервер.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly auth = inject(AuthService);
  protected readonly notifier = inject(Notifier);
}
