import { inject } from '@angular/core';
import { HttpErrorResponse, type HttpInterceptorFn, } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError } from 'rxjs';
import { UserService } from '../services/user.service';
import { isInvalidSession } from '../../shared/utils/is-invalid-session';

/** Expired sessions on protected requests return the user to sign in. */
export const sessionInterceptor: HttpInterceptorFn = (request, next) => {
  const users = inject(UserService);
  const router = inject(Router);

  return next(request).pipe(
    catchError(async (error: unknown) => {
      const responseError = await getResponseError(error);
      if (isInvalidSession(responseError)) {
        const wasSignedIn = users.currentUser() !== null;
        users.clearUser();

        if (wasSignedIn) {
          void router.navigate(['/login'], { queryParams: { expired: '1' } });
        }
      }
      throw responseError;
    }),
  );
};

async function getResponseError(error: unknown): Promise<unknown> {
  if (
    !(error instanceof HttpErrorResponse) ||
    !(error.error instanceof Blob) ||
    !error.error.type.startsWith('application/json')
  ) {
    return error;
  }

  try {
    return new HttpErrorResponse({
      error: JSON.parse(await error.error.text()),
      headers: error.headers,
      status: error.status,
      statusText: error.statusText,
      url: error.url ?? undefined,
    });
  } catch {
    return error;
  }
}
