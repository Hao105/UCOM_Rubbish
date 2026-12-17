import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '@env/environment';
import { MessageService } from 'primeng/api';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

const LOGIN_URL = `${environment.apiUrl}/Auth/login`;
const FALLBACK_500 = '系統發生錯誤，請稍後再試。';

/**
 * Attaches `Authorization: Bearer <token>` to API calls.
 * On 401: clears the session and goes to Login.
 * On 5xx: shows a friendly toast with the server's safe message (never a stack trace).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);

  const auth = inject(AuthService);
  const router = inject(Router);
  const messages = inject(MessageService);
  const token = auth.getToken();
  const outgoing = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse) {
        // A wrong password on the login call is a normal 401: the Login page shows it.
        if (err.status === 401 && req.url !== LOGIN_URL) {
          auth.logout();
          router.navigateByUrl('/login').catch((err: unknown) => console.error(err));
        } else if (err.status >= 500) {
          messages.add({
            severity: 'error',
            summary: '系統錯誤',
            detail: serverMessage(err),
            life: 5000,
          });
        }
      }
      return throwError(() => err);
    }),
  );
};

function serverMessage(err: HttpErrorResponse): string {
  const message = (err.error as { message?: unknown } | null)?.message;
  return typeof message === 'string' && message.length > 0 ? message : FALLBACK_500;
}
