import { HttpErrorResponse } from '@angular/common/http';

/**
 * Помилка API у зручному для інтерфейсу вигляді.
 * Сервер повертає ProblemDetails (RFC 9457): title, status, detail, а для 400 — errors { Поле: [повідомлення] }.
 */
export interface ApiProblem {
  status: number;
  title: string;
  detail: string | null;
  /** Помилки полів; ключі — як у сервера (Name, Amount…). */
  fieldErrors: Record<string, string[]>;
}

const FALLBACK: Record<number, string> = {
  0: 'Сервер недоступний. Перевірте, що SubTracker.Api запущено.',
  401: 'Сеанс завершився. Увійдіть знову.',
  403: 'Недостатньо прав для цієї дії.',
  404: 'Запис не знайдено.',
  409: 'Конфлікт із поточним станом даних.',
  422: 'Порушено бізнес-правило.',
  500: 'Внутрішня помилка сервера.',
};

export function toProblem(error: unknown): ApiProblem {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: -1, title: 'Неочікувана помилка', detail: String(error), fieldErrors: {} };
  }

  const body = error.error as Partial<{ title: string; detail: string; errors: Record<string, string[]> }> | null;
  const isProblem = body !== null && typeof body === 'object';
  return {
    status: error.status,
    title: (isProblem && body.title) || FALLBACK[error.status] || `Помилка ${error.status}`,
    detail: (isProblem && body.detail) || (FALLBACK[error.status] ?? null),
    fieldErrors: (isProblem && body.errors) || {},
  };
}

/** Перше повідомлення про помилку поля без урахування регістру ключа (Name ↔ name). */
export function fieldError(problem: ApiProblem, field: string): string | null {
  const key = Object.keys(problem.fieldErrors).find(k => k.toLowerCase() === field.toLowerCase());
  return key ? (problem.fieldErrors[key]?.[0] ?? null) : null;
}
