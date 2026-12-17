import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { routes } from './app.routes';
import { signIn } from './core/auth/auth.test-helpers';

describe('/token-usage route', () => {
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    router = TestBed.inject(Router);
  });

  afterEach(() => sessionStorage.clear());

  it('lets an Admin reach /token-usage', async () => {
    signIn(['Admin']);
    await router.navigateByUrl('/token-usage');
    expect(router.url).toBe('/token-usage');
  });

  it('redirects a non-Admin away from /token-usage', async () => {
    signIn(['User']);
    await router.navigateByUrl('/token-usage');
    expect(router.url).toBe('/app-roles');
  });
});
