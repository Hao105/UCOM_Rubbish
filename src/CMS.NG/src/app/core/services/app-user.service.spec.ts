import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { AppUserService } from './app-user.service';

describe('AppUserService', () => {
  let service: AppUserService;
  let backend: HttpTestingController;
  const base = `${environment.apiUrl}/app-users`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AppUserService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('get and delete encode the UserId in the path', () => {
    service.get('admin@example.com').subscribe();
    backend.expectOne(`${base}/admin%40example.com`).flush({});

    service.delete('a b').subscribe();
    const del = backend.expectOne(`${base}/a%20b`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });

  it('query POSTs the filter body, with unchecked isActive as null', () => {
    service.query({ keyword: null, isActive: null }).subscribe();
    const req = backend.expectOne(`${base}/query`);
    expect(req.request.body).toEqual({ keyword: null, isActive: null });
    req.flush([]);
  });

  it('create sends only userId, userName and isActive (no password)', () => {
    service.create({ userId: 'erin', userName: 'Erin', isActive: true }).subscribe();
    const req = backend.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ userId: 'erin', userName: 'Erin', isActive: true });
    req.flush({ userId: 'erin' });
  });
});
