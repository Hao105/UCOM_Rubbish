import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Lets a route through only when the signed-in user has the given role.
 * Anyone else is sent to the default landing page ('/'), which the app redirects to its first page.
 * Use after authGuard so that signed-out users are handled first.
 */
export const roleGuard =
  (role: string): CanActivateFn =>
  () => {
    if (inject(AuthService).roles().includes(role)) return true;
    return inject(Router).createUrlTree(['/']);
  };
