import { HttpErrorResponse } from '@angular/common/http';

export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'ui.cannotReachTheServerPleaseTryAgain';
    if (error.status === 429)
      return 'ui.requestRateLimit';
    const message = error.error?.message;
    if (Array.isArray(message)) return message.join(' ');
    if (typeof message === 'string') return message;
  }
  return 'ui.somethingWentWrongPleaseTryAgain';
}
