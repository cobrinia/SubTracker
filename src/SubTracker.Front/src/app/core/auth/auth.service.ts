import { HttpBackend, HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Дані користувача з access token (JWT від Keycloak). */
export interface AuthUser {
  sub: string;
  name: string;
  username: string;
  email: string;
  roles: string[];
  /** Час завершення дії токена, мс від епохи. */
  expiresAt: number;
}

interface Session {
  accessToken: string;
  idToken: string | null;
  user: AuthUser;
}

interface TokenResponse {
  access_token: string;
  id_token?: string;
}

const SESSION_KEY = 'subtracker.session';
const PKCE_KEY = 'subtracker.pkce';

/**
 * Вхід через Keycloak за потоком OAuth 2.0 Authorization Code + PKCE (OpenID Connect).
 * Пароль користувач вводить лише на сторінці Keycloak; застосунок отримує одноразовий код
 * і обмінює його на access token, показавши code_verifier, хеш якого був надісланий на початку.
 *
 * Стан сесії належить цьому сервісу (core, singleton) і доступний компонентам як signals.
 * Токен зберігається в sessionStorage: він зникає після закриття вкладки, але доступний
 * JavaScript-коду сторінки — тому застосунок не використовує innerHTML з даних користувача (захист від XSS).
 * Роль у токені лише керує інтерфейсом; права остаточно перевіряє SubTracker.Api.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  // HttpBackend обходить interceptors: запит до Keycloak не має отримувати Bearer-токен нашого API.
  private readonly http = new HttpClient(inject(HttpBackend));
  private readonly endpoints = `${environment.auth.issuer}/protocol/openid-connect`;

  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);

  /**
   * Метод, а не computed: computed запам'ятав би результат, і прострочений токен вважався б дійсним,
   * поки сесія не зміниться. Читання signal всередині робить метод реактивним у шаблонах.
   */
  isAuthenticated(): boolean {
    const s = this.session();
    return s !== null && s.user.expiresAt > Date.now();
  }

  isAdmin(): boolean {
    return this.hasRole('admin');
  }

  accessToken(): string | null {
    return this.isAuthenticated() ? this.session()!.accessToken : null;
  }

  hasRole(role: string): boolean {
    return this.isAuthenticated() && (this.user()?.roles.includes(role) ?? false);
  }

  /** Крок 1: перенаправити на сторінку входу Keycloak з code_challenge. */
  async login(returnUrl = '/subscriptions'): Promise<void> {
    const verifier = randomString(48);
    const state = randomString(24);
    const challenge = await sha256Base64Url(verifier);
    sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state, returnUrl }));

    const params = new HttpParams()
      .set('response_type', 'code')
      .set('client_id', environment.auth.clientId)
      .set('redirect_uri', this.redirectUri())
      .set('scope', environment.auth.scope)
      .set('state', state)
      .set('code_challenge', challenge)
      .set('code_challenge_method', 'S256');
    window.location.assign(`${this.endpoints}/auth?${params.toString()}`);
  }

  /** Крок 2: Keycloak повернув ?code=…&state=… — обміняти код на токен. Повертає returnUrl. */
  async completeLogin(code: string, state: string): Promise<string> {
    const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) ?? 'null') as
      | { verifier: string; state: string; returnUrl: string }
      | null;
    sessionStorage.removeItem(PKCE_KEY);
    if (!saved || saved.state !== state) {
      throw new Error('Невідповідність параметра state: вхід скасовано (можлива підробка запиту).');
    }

    const body = new HttpParams()
      .set('grant_type', 'authorization_code')
      .set('client_id', environment.auth.clientId)
      .set('code', code)
      .set('redirect_uri', this.redirectUri())
      .set('code_verifier', saved.verifier);
    const tokens = await firstValueFrom(
      this.http.post<TokenResponse>(`${this.endpoints}/token`, body.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }),
    );

    const session: Session = {
      accessToken: tokens.access_token,
      idToken: tokens.id_token ?? null,
      user: parseUser(tokens.access_token),
    };
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    this.session.set(session);
    return saved.returnUrl;
  }

  /** Локально забути сесію (наприклад, коли API відповів 401). */
  clear(): void {
    sessionStorage.removeItem(SESSION_KEY);
    this.session.set(null);
  }

  /** Вийти також із сесії Keycloak. */
  logout(): void {
    const idToken = this.session()?.idToken;
    this.clear();
    let params = new HttpParams()
      .set('client_id', environment.auth.clientId)
      .set('post_logout_redirect_uri', `${window.location.origin}/login`);
    if (idToken) params = params.set('id_token_hint', idToken);
    window.location.assign(`${this.endpoints}/logout?${params.toString()}`);
  }

  private redirectUri(): string {
    return `${window.location.origin}/auth/callback`;
  }

  private restore(): Session | null {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      return null;
    }
  }
}

/** Розбирає payload JWT. Підпис тут не перевіряється — це робить сервер; клієнт лише показує дані. */
export function parseUser(accessToken: string): AuthUser {
  const payloadPart = accessToken.split('.')[1] ?? '';
  const json = decodeURIComponent(
    Array.from(atob(payloadPart.replace(/-/g, '+').replace(/_/g, '/')))
      .map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0'))
      .join(''),
  );
  const p = JSON.parse(json) as Record<string, unknown>;
  const roles = Array.isArray(p['roles']) ? (p['roles'] as string[]) : [];
  return {
    sub: String(p['sub'] ?? ''),
    name: String(p['name'] ?? p['preferred_username'] ?? ''),
    username: String(p['preferred_username'] ?? ''),
    email: String(p['email'] ?? ''),
    roles,
    expiresAt: Number(p['exp'] ?? 0) * 1000,
  };
}

function randomString(bytes: number): string {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return base64Url(data);
}

async function sha256Base64Url(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return base64Url(new Uint8Array(digest));
}

function base64Url(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach(b => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
