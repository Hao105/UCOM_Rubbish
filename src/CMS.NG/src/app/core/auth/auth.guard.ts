import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const CHANGE_PASSWORD_PATH = '/change-password';

/**
 * Blocks app routes without a token and sends the user to Login (remembering where they were going).
 * A user with a pending password change can only reach the change-password page. The API enforces this too.
 */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.getToken()) {
    return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
  }
  const path = state.url.split('?')[0];
  if (auth.passwordChangePending() && path !== CHANGE_PASSWORD_PATH) {
    return router.createUrlTree([CHANGE_PASSWORD_PATH]);
  }
  return true;
};
