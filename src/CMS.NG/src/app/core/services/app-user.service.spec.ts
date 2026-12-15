import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { AppUserService } from './app-user.service';
import { LookupService } from './lookup.service';
import { AppUser, AppUserRequest } from '../models/app-user.model';

describe('AppUserService', () => {
  let service: AppUserService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/app-users`;

  const user: AppUser = {
    pkid: 1,
    userId: 'helen',
    userName: 'Helen',
    isActive: true,
    passwordUpdatedTime: null,
    roleCount: 1,
    roles: [{ pkid: 1, roleId: 'Admin', roleName: 'Administrator' }],
  };
  const request: AppUserRequest = { pkid: 1, userId: 'helen', userName: 'Helen', isActive: true, roleIds: ['Admin'] };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AppUserService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getAll() GETs /app-users', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([user]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([user]);
  });

  it('query() POSTs the filter to /app-users/query', () => {
    const filter = { keyword: 'hel', isActive: true, roleId: 'Admin' };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([user]);
  });

  it('get() GETs /app-users/{pkid}', () => {
    service.get(1).subscribe((u) => expect(u.userId).toBe('helen'));
    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(user);
  });

  it('create() POSTs the request and returns the new pkid', () => {
    service.create(request).subscribe((res) => expect(res.pkid).toBe(5));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush({ pkid: 5 });
  });

  it('update() PUTs to /app-users with pkid in the body', () => {
    service.update(request).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(request);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /app-users/{pkid}', () => {
    service.delete(3).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('LookupService.appRoles() GETs /lookups/app-roles', () => {
    TestBed.inject(LookupService).appRoles().subscribe((rows) => expect(rows).toEqual(user.roles));
    const req = http.expectOne(`${environment.apiUrl}/lookups/app-roles`);
    expect(req.request.method).toBe('GET');
    req.flush(user.roles);
  });
});
