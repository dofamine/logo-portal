import { HttpErrorResponse } from '@angular/common/http';

export function isInvalidSession(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    error.status === 401 &&
    error.error?.code === 'SESSION_INVALID'
  );
}
