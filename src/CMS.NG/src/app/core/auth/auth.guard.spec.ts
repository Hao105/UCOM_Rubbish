import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Router, UrlTree, provideRouter } from '@angular/router';
import { authGuard } from './auth.guard';
import { signIn, signInPendingPasswordChange } from './auth.test-helpers';
import { AUTH_STORAGE_KEY } from './auth.service';

describe('authGuard', () => {
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  const run = (url: string) =>
    TestBed.runInInjectionContext(() =>
      (authGuard as CanActivateFn)({} as never, { url } as never),
    );

  it('redirects to /login with returnUrl when there is no token', () => {
    const result = run('/app-roles/3');

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/login?returnUrl=%2Fapp-roles%2F3');
  });

  it('allows navigation when a token is stored', () => {
    signIn(['User']);
    expect(run('/app-roles')).toBeTrue();
  });

  it('sends a user with a pending password change to the change-password page', () => {
    signInPendingPasswordChange();

    const result = run('/app-roles');

    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/change-password');
  });

  it('lets a user with a pending password change reach the change-password page', () => {
    signInPendingPasswordChange();
    expect(run('/change-password')).toBeTrue();
  });

  it('treats an expired token as signed out and clears it', () => {
    signIn(['User'], { expiresAtSeconds: Math.floor(Date.now() / 1000) - 60 });

    const result = run('/app-roles');

    expect(result instanceof UrlTree).toBeTrue();
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });
});
