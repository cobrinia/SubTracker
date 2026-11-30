// Сценарії для scripts/lab4-screens.mjs (знімки для звіту ЛР № 4).
const listReady = '!!document.querySelector("table") || document.body.innerText.includes("Підписок ще немає") || document.body.innerText.includes("За цими фільтрами")';
const path = p => `location.pathname === ${JSON.stringify(p)}`;

/** Перехоплення запитів до списку підписок: 'delay' — затримка (стан loading), 'fail' — мережна помилка. */
async function interceptList(t, mode) {
  if (!mode) { await t.cdp('Fetch.disable'); return; }
  await t.cdp('Fetch.enable', { patterns: [{ urlPattern: '*/api/v1/subscriptions?*', requestStage: 'Request' }] });
  if (!t._hooked) {
    t._hooked = true;
    t.on(async m => {
      if (m.method !== 'Fetch.requestPaused') return;
      const id = m.params.requestId;
      if (t._mode === 'fail') await t.cdp('Fetch.failRequest', { requestId: id, errorReason: 'ConnectionRefused' }).catch(() => {});
      else { await t.sleep(4000); await t.cdp('Fetch.continueRequest', { requestId: id }).catch(() => {}); }
    });
  }
  t._mode = mode;
}

/** Вибір пункту <select> за текстом (значення опцій — [ngValue]). */
const pick = (t, sel, text) => t.evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)});
  const i = [...el.options].findIndex(o => o.textContent.includes(${JSON.stringify(text)})); if (i < 0) throw new Error('no option ' + ${JSON.stringify(text)});
  el.selectedIndex = i; el.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);

export async function probe(t) {
  await t.goto('/login');
  await t.shot('probe-login');
}

export async function user(t) {
  // 1. Анонім: guard → /login?returnUrl
  await t.goto('/subscriptions/new');
  await t.waitFor(path('/login'));
  t.log('guard redirect →', await t.evaluate('location.href'));
  await t.shot('guard-anon-login');

  // 2. Keycloak (PKCE) і повернення до returnUrl
  const submit = await t.login('maria');
  await submit('keycloak-login');
  await t.waitFor(path('/subscriptions/new'));
  t.log('after login →', await t.evaluate('location.href'));

  // прибирання після попередніх спроб: власні дублікати, створені скриптом
  const me = (await t.api('/me')).body;
  for (const sub of (await t.api('/subscriptions?pageSize=100')).body.items)
    if (sub.ownerId === me.id && ['Netflix Premium', 'YouTube Premium'].includes(sub.name)) t.log('cleanup', sub.id, (await t.api('/subscriptions/' + sub.id, { method: 'DELETE' })).status);

  // 3. Список
  await t.goto('/subscriptions');
  await t.waitFor(listReady);
  await t.shot('list', { full: true });

  // 4. Стан завантаження і помилки з кнопкою «Повторити»
  await interceptList(t, 'delay');
  await t.goto('/subscriptions');
  await t.sleep(900);
  await t.shot('list-loading');
  await t.sleep(4000);
  await interceptList(t, 'fail');
  await t.goto('/subscriptions');
  await t.waitText('Повторити');
  await t.shot('list-error-retry');
  await interceptList(t, null);
  await t.clickText('button', 'Повторити');
  await t.waitFor('!!document.querySelector("table")');
  t.log('retry ok');

  // 5. Фільтри / пошук / порожній стан
  await t.evaluate(`(() => { const s = document.querySelectorAll('.filters select');
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
    set(s[0], 'Active'); set(s[1], '2'); return true; })()`);
  await t.sleep(900);
  await t.shot('list-filter-status-category');
  await t.evaluate(`(() => { const s = document.querySelectorAll('.filters select');
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
    set(s[0], ''); set(s[1], ''); set(s[3], 'Amount:Desc'); return true; })()`);
  await t.fill('.filters input[type=search]', 'о');
  await t.sleep(900);
  await t.shot('list-search-sort');
  await t.fill('.filters input[type=search]', 'zzz');
  await t.waitText('За цими фільтрами');
  await t.shot('list-empty');

  // 6. Деталі
  await t.goto('/subscriptions/2');
  await t.waitText('Останні платежі');
  await t.shot('details', { full: true });

  // 7. Форма створення: клієнтська валідація
  await t.goto('/subscriptions/new');
  await t.waitFor('!!document.querySelector("#name")');
  await t.clickText('button[type=submit]', '');
  await t.sleep(400);
  await t.shot('create-required-errors', { full: true });
  await t.fill('#name', 'Y');
  await t.fill('#amount', '-5');
  await t.fill('#currency', 'uah');
  await t.fill('#nextChargeDate', '2026-12-15');
  await t.fill('#endDate', '2026-12-01');
  await t.fill('#remindDaysBefore', '45');
  await t.sleep(300);
  await t.shot('create-invalid-values', { full: true });

  // 8. Заповнення коректними значеннями
  await t.fill('#name', 'YouTube Premium');
  await pick(t, '#categoryId', 'Стрімінг');
  await pick(t, '#paymentMethodId', 'ПриватБанк');
  await t.fill('#amount', '199');
  await t.fill('#currency', 'UAH');
  await t.fill('#endDate', '');
  await t.fill('#remindDaysBefore', '3');
  // 9. Успішне створення
  await t.sleep(200);
  await t.shot('create-valid', { full: true });
  await t.click('button[type=submit]');
  await t.waitFor('/^\\/subscriptions\\/\\d+$/.test(location.pathname)');
  const newId = await t.evaluate('location.pathname.split("/").pop()');
  t.log('created id', newId);
  await t.waitText('Останні платежі');
  await t.shot('create-success-details');

  // 10. Редагування: попереднє заповнення → PUT
  await t.goto(`/subscriptions/${newId}/edit`);
  await t.waitFor('document.querySelector("#name")?.value === "YouTube Premium"');
  await t.shot('edit-prefilled', { full: true });
  await t.fill('#amount', '229');
  await pick(t, '#period', 'щороку');
  await t.click('button[type=submit]');
  await t.waitFor(path(`/subscriptions/${newId}`));
  await t.waitText('Зміни збережено');
  await t.shot('edit-saved');

  // 10a. Серверна перевірка: 409 — підписка з такою назвою вже є у власника
  await t.goto('/subscriptions/new');
  await t.waitFor('!!document.querySelector("#name")');
  await t.fill('#name', 'YouTube Premium');
  await pick(t, '#categoryId', 'Стрімінг');
  await pick(t, '#paymentMethodId', 'ПриватБанк');
  await t.fill('#amount', '199');
  await t.fill('#currency', 'UAH');
  await t.fill('#nextChargeDate', '2026-12-20');
  await t.click('button[type=submit]');
  await t.waitText('вже існує');
  await t.shot('create-server-409', { full: true });
  await t.goto(`/subscriptions/${newId}`);
  await t.waitText('Останні платежі');

  // 11. Видалення з підтвердженням
  await t.clickText('button', 'Видалити');
  await t.waitFor('!!document.querySelector("dialog[open]")');
  await t.shot('delete-confirm');
  await t.evaluate(`[...document.querySelectorAll('dialog[open] button')].pop().click(), true`);
  await t.waitFor(path('/subscriptions'));
  await t.waitFor(listReady);
  await t.shot('delete-done-list');

  // 12. Конфлікт бізнес-правила: списання призупиненої підписки → 409
  await t.goto('/subscriptions/6');
  await t.waitText('Останні платежі');
  await t.clickText('button', 'Провести списання');
  await t.sleep(900);
  await t.shot('charge-paused-409');

  // 13. 404 / неправильний id / чужий запис (403)
  await t.goto('/subscriptions/999999');
  await t.waitText('не знайдено');
  await t.shot('details-404');
  await t.goto('/subscriptions/abc');
  await t.waitText('не знайдено');
  t.log('invalid id url', await t.evaluate('location.href'));
  await t.shot('details-invalid-id');
  await t.goto('/subscriptions/3');
  await t.waitText('Доступ заборонено').catch(() => {});
  t.log('foreign subscription 3 →', await t.evaluate('location.href'));
  await t.shot('details-foreign-403');
  await t.goto('/no/such/page');
  await t.waitText('не знайдено');
  await t.shot('route-404');

  // 14. Роль: user → /categories → /forbidden
  await t.goto('/categories');
  await t.waitFor(path('/forbidden'));
  await t.shot('role-guard-forbidden');

  // 15. Календар (AsyncPipe)
  await t.goto('/calendar');
  await t.waitText('Календар списань');
  await t.sleep(600);
  await t.shot('calendar', { full: true });

  // 16. Адаптивність: ширина телефону
  await t.goto('/subscriptions');
  await t.waitFor(listReady);
  await t.shot('list-mobile', { width: 390, full: true });

  // 17. Прострочений/зіпсований токен → 401 → інтерсептор → /login?expired=1
  await t.evaluate(`(() => { const s = JSON.parse(sessionStorage.getItem('subtracker.session'));
    s.accessToken = s.accessToken.slice(0, -6) + 'AAAAAA'; sessionStorage.setItem('subtracker.session', JSON.stringify(s)); return true; })()`);
  await t.goto('/subscriptions');
  await t.waitFor(path('/login'));
  t.log('401 →', await t.evaluate('location.href'));
  await t.shot('http-401-relogin');
}

export async function admin(t) {
  const submit = await t.login('admin');
  await submit();
  await t.goto('/subscriptions');
  await t.waitFor(listReady);
  await t.shot('admin-list', { full: true });
  await t.goto('/categories');
  await t.waitFor('!!document.querySelector("table")');
  await t.shot('admin-categories', { full: true });

  // клієнтська валідація назви категорії
  await t.fill('#new-name', 'Я');
  await t.clickText('button', 'Додати');
  await t.sleep(400);
  await t.shot('category-invalid');

  // створення і видалення порожньої категорії
  await t.fill('#new-name', 'Ігри');
  await t.clickText('button', 'Додати');
  await t.waitText('створено');
  await t.shot('category-created');
  // дублікат → 409
  await t.fill('#new-name', 'Ігри');
  await t.clickText('button', 'Додати');
  await t.sleep(900);
  await t.shot('category-duplicate-409');

  const deleteRow = async (name) => {
    await t.evaluate(`(() => { const row = [...document.querySelectorAll('tbody tr')].find(r => r.cells[0].textContent.trim() === ${JSON.stringify(name)});
      [...row.querySelectorAll('button')].find(b => b.textContent.includes('Видалити')).click(); return true; })()`);
    await t.waitFor('!!document.querySelector("dialog[open]")');
  };
  // категорія з підписками → 409
  await deleteRow('Музика');
  await t.shot('category-delete-confirm');
  await t.evaluate(`[...document.querySelectorAll('dialog[open] button')].pop().click(), true`);
  await t.sleep(900);
  await t.shot('category-delete-409');
  // порожня категорія → 204
  await deleteRow('Ігри');
  await t.evaluate(`[...document.querySelectorAll('dialog[open] button')].pop().click(), true`);
  await t.waitText('видалено');
  await t.shot('category-deleted');
}

export async function mobile(t) {
  const submit = await t.login('maria');
  await submit();
  await t.goto('/subscriptions');
  await t.waitFor(listReady);
  await t.shot('list-mobile', { width: 390, full: true });
}
