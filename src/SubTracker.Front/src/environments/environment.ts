/**
 * Налаштування production-збірки (ng build).
 * Тут лише публічні адреси й ідентифікатори: клієнтський bundle може прочитати будь-хто,
 * тому паролі, client secret і рядки підключення сюди не потрапляють ніколи.
 */
export const environment = {
  production: true,
  /** API розгортається на тому самому джерелі, що й клієнт (або за reverse proxy). */
  apiUrl: '/api/v1',
  auth: {
    issuer: 'http://localhost:8080/realms/subtracker',
    /** Публічний клієнт Keycloak: без секрету, вхід через Authorization Code + PKCE. */
    clientId: 'subtracker-client',
    scope: 'openid profile email',
  },
};
