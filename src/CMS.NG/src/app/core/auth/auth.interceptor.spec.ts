import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { environment } from '@env/environment';
import { MessageService } from 'primeng/api';
import { AUTH_STORAGE_KEY } from './auth.service';
import { authInterceptor } from './auth.interceptor';
import { signIn } from './auth.test-helpers';

describe('authInterceptor', () => {
  const api = `${environment.apiUrl}/app-roles`;
  let http: HttpClient;
  let backend: HttpTestingController;
  let router: Router;
  let messages: MessageService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        MessageService,
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    messages = TestBed.inject(MessageService);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    spyOn(messages, 'add');
  });

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  it('attaches Authorization: Bearer <token> from session storage to API calls', () => {
    const profile = signIn(['Admin']);
    http.get(api).subscribe();

    const req = backend.expectOne(api);
    expect(req.request.headers.get('Authorization')).toBe(`Bearer ${profile.accessToken}`);
    req.flush([]);
  });

  it('does not attach a header when signed out', () => {
    http.get(api).subscribe();

    const req = backend.expectOne(api);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush([]);
  });

  it('does not touch requests to other origins', () => {
    signIn(['Admin']);
    http.get('https://example.com/other').subscribe();

    const req = backend.expectOne('https://example.com/other');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({});
  });

  it('on 401 clears session storage and redirects to the Login page', () => {
    signIn(['Admin']);
    let errorStatus: number | undefined;
    http.get(api).subscribe({ error: (e) => (errorStatus = e.status) });

    backend.expectOne(api).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(errorStatus).toBe(401);
    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('on 500 shows a friendly toast with the safe server message and still passes the error on', () => {
    let errorStatus: number | undefined;
    http.get(api).subscribe({ error: (e) => (errorStatus = e.status) });

    backend.expectOne(api).flush(
      { message: 'An unexpected error occurred.' },
      { status: 500, statusText: 'Internal Server Error' },
    );

    expect(errorStatus).toBe(500);
    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'error',
      detail: 'An unexpected error occurred.',
    }));
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('on 500 with no safe message falls back to a generic toast', () => {
    http.get(api).subscribe({ error: () => {} });

    backend.expectOne(api).flush('<html>boom</html>', { status: 500, statusText: 'Internal Server Error' });

    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({
      severity: 'error',
      detail: '系統發生錯誤，請稍後再試。',
    }));
  });

  it('a 401 does not show a toast (it redirects to Login instead)', () => {
    signIn(['Admin']);
    http.get(api).subscribe({ error: () => {} });

    backend.expectOne(api).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(messages.add).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('a wrong password on the login call does not clear anything or redirect', () => {
    signIn(['Admin']);
    http.post(`${environment.apiUrl}/Auth/login`, { userId: 'alice', password: 'x' }).subscribe({ error: () => {} });

    backend.expectOne(`${environment.apiUrl}/Auth/login`).flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).not.toBeNull();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });
});
