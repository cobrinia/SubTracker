// Знімки екрана для звіту ЛР № 4: керує встановленим Microsoft Edge через Chrome DevTools Protocol
// (без сторонніх пакетів: Node 22+ має вбудований WebSocket).
// Потрібні запущені Keycloak (8080), SubTracker.Api (5080) і `ng serve` (4200).
// Запуск: node scripts\lab4-screens.mjs <сценарій>   → PNG у logs\lab4-shots\
// Облікові записи — тестові користувачі локального realm subtracker (keycloak\realm-subtracker.json).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const APP = 'http://localhost:4200';
const OUT = join(process.cwd(), 'logs', 'lab4-shots');
const LOG = join(OUT, 'run.log');
const PORT = 9333;
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TEST_PASSWORD = 'Passw0rd!'; // тестовий пароль із realm-subtracker.json

mkdirSync(OUT, { recursive: true });
const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); console.log(s); appendFileSync(LOG, s + '\n'); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const edge = spawn(EDGE, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${join(tmpdir(), 'subtracker-edge-' + Date.now())}`,
  '--window-size=1366,900', '--lang=uk', '--no-first-run', '--disable-features=Translate', 'about:blank',
], { stdio: 'ignore' });

let targets;
for (let i = 0; i < 50; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.some(t => t.type === 'page')) break; } catch { /* ще стартує */ }
  await sleep(200);
}
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(); const handlers = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
  else if (m.method) handlers.forEach(h => h(m));
});
const cdp = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params })); });

await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Network.enable');
await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: process.env.THEME ?? 'light' }] });
await cdp('Emulation.setLocaleOverride', { locale: 'uk-UA' }).catch(() => {});
handlers.push(m => { if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') log('  [console.error]', m.params.args.map(a => a.value ?? a.description).join(' ')); });
handlers.push(m => { if (m.method === 'Network.responseReceived' && m.params.response.url.includes('/api/v1/')) log('  [http]', m.params.response.status, m.params.response.url.replace('http://localhost:4200', '')); });

const evaluate = async (expr) => {
  const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
};
const waitFor = async (js, timeout = 15000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) { try { if (await evaluate(js)) return true; } catch { /* навігація */ } await sleep(150); }
  throw new Error('timeout: ' + js);
};
const waitText = (text, timeout) => waitFor(`document.body && document.body.innerText.includes(${JSON.stringify(text)})`, timeout);
const goto = async (url) => { await cdp('Page.navigate', { url: url.startsWith('http') ? url : APP + url }); await sleep(400); await waitFor('document.readyState === "complete"'); };
const click = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('no ' + ${JSON.stringify(sel)}); el.click(); return true; })()`);
const clickText = (sel, text) => evaluate(`(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.textContent.trim().includes(${JSON.stringify(text)})); if (!el) throw new Error('no ' + ${JSON.stringify(text)}); el.click(); return true; })()`);
const fill = (sel, value) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('no ' + ${JSON.stringify(sel)});
  el.focus(); const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(String(value))});
  el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); el.dispatchEvent(new Event('blur')); return true; })()`);
const settle = () => sleep(700);

let shotNo = 0;
async function shot(name, { full = false, width = 1366 } = {}) {
  await settle();
  let height = 900;
  if (width !== 1366) { await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 }); await sleep(400); }
  if (full) height = Math.min(4000, Math.max(900, await evaluate('Math.ceil(document.documentElement.scrollHeight)')));
  await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
  await sleep(250);
  const { data } = await cdp('Page.captureScreenshot', { format: 'png' });
  const file = `${String(++shotNo).padStart(2, '0')}-${name}.png`;
  writeFileSync(join(OUT, file), Buffer.from(data, 'base64'));
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
  log('shot', file);
}

async function login(user) {
  if (!(await evaluate('location.pathname')).startsWith('/login')) await goto('/login');
  await clickText('button', 'Увійти');
  await waitFor('!!document.querySelector("#username")');
  return async (screenshot) => {
    await fill('#username', user);
    await fill('#password', TEST_PASSWORD);
    if (screenshot) await shot(screenshot);
    await click('#kc-login');
    await waitFor('location.href.startsWith("http://localhost:4200/") && !location.pathname.startsWith("/auth")', 20000);
    await settle();
  };
}
async function logout() {
  await evaluate('sessionStorage.clear(); true');
  await goto('http://localhost:8080/realms/subtracker/protocol/openid-connect/logout');
  try { await click('#kc-logout'); await sleep(800); } catch { /* немає підтвердження */ }
}
const api = (path, init = {}) => evaluate(`(async () => {
  const s = JSON.parse(sessionStorage.getItem('subtracker.session'));
  const r = await fetch('/api/v1${path}', { ...${JSON.stringify(init)}, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.accessToken } });
  const t = await r.text(); return { status: r.status, body: t ? JSON.parse(t) : null };
})()`);

const scenario = process.argv[2] ?? 'probe';
try {
  const mod = await import(`./lab4-scenarios.mjs`);
  await mod[scenario]({ goto, click, clickText, fill, shot, waitFor, waitText, evaluate, login, logout, api, cdp, log, sleep, settle, on: fn => handlers.push(fn) });
  log('DONE', scenario);
} catch (e) {
  log('ERROR', e.message);
  try { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(OUT, 'zz-error.png'), Buffer.from(data, 'base64')); } catch { /* */ }
  process.exitCode = 1;
} finally {
  ws.close(); edge.kill();
}
