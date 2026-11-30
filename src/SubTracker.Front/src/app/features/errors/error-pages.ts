import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Маршрут '**' і перенаправлення з resolver, коли запис не знайдено або id некоректний. */
@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink],
  template: `
    <section class="card narrow center">
      <p class="big">404</p>
      <h1>Сторінку або запис не знайдено</h1>
      <p>Можливо, підписку видалено або адреса містить помилку.</p>
      <a routerLink="/subscriptions" class="btn btn-primary">До списку підписок</a>
    </section>
  `,
})
export class NotFoundPage {}

/** Роль користувача не дозволяє відкрити розділ (roleGuard) або сервер відповів 403. */
@Component({
  selector: 'app-forbidden-page',
  imports: [RouterLink],
  template: `
    <section class="card narrow center">
      <p class="big">403</p>
      <h1>Доступ заборонено</h1>
      <p>Цей розділ або запис недоступний для вашої ролі.</p>
      <a routerLink="/subscriptions" class="btn btn-primary">До списку підписок</a>
    </section>
  `,
})
export class ForbiddenPage {}
