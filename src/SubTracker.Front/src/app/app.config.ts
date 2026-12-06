import { registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import localeUk from '@angular/common/locales/uk';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/http/auth.interceptor';
// Підключення анімацій
import { provideAnimations } from '@angular/platform-browser/animations';
// Українська локаль для DatePipe і CurrencyPipe: «5 груд. 2026 р.», «449,00 ₴».
registerLocaleData(localeUk);

/**
 * Кореневі providers застосунку (standalone, без NgModule).
 * withComponentInputBinding — параметри маршруту, query і дані resolver приходять у компонент як input().
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAnimations(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
    { provide: LOCALE_ID, useValue: 'uk' },
  ],
};
