import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { AuthService } from './auth.service';

describe('AuthService.resetPassword', () => {
  let service: AuthService;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('POSTs only the target UserId to /Auth/reset-password', () => {
    service.resetPassword('carol').subscribe();
    const req = backend.expectOne(`${environment.apiUrl}/Auth/reset-password`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ userId: 'carol' });
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
