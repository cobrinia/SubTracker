/**
 * Налаштування для ng serve (configuration "development").
 * Запити на /api пересилає proxy dev-сервера (src/proxy.conf.json) на SubTracker.Api: http://localhost:5080,
 * тому для браузера API знаходиться на тому самому джерелі (localhost:4200) і CORS для нього не потрібен.
 */
export const environment = {
  production: false,
  apiUrl: '/api/v1',
  auth: {
    issuer: 'http://localhost:8080/realms/subtracker',
    clientId: 'subtracker-client',
    scope: 'openid profile email',
  },
};
