import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CanActivateFn, Router, UrlTree, provideRouter } from '@angular/router';
import { roleGuard } from './role.guard';
import { signIn } from './auth.test-helpers';

describe('roleGuard', () => {
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  const run = (role: string) =>
    TestBed.runInInjectionContext(() => (roleGuard(role) as CanActivateFn)({} as never, { url: '/x' } as never));

  it('allows navigation when the signed-in user has the role', () => {
    signIn(['Admin']);
    expect(run('Admin')).toBeTrue();
  });

  it('allows navigation when the role is one of several roles', () => {
    signIn(['User', 'Admin']);
    expect(run('Admin')).toBeTrue();
  });

  it('redirects to the default landing page when the user lacks the role', () => {
    signIn(['User']);
    const result = run('Admin');
    expect(result instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(result as UrlTree)).toBe('/');
  });
});
