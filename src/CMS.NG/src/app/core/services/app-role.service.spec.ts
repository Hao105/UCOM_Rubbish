import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { AppRoleService } from './app-role.service';
import { AppRole, AppRoleRequest } from '../models/app-role.model';

describe('AppRoleService', () => {
  let service: AppRoleService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/app-roles`;

  const role: AppRole = {
    pkid: 1,
    roleId: 'Admin',
    roleName: 'Administrator',
    permissionLevel: 1,
    description: '系統管理員',
    userCount: 1,
    users: [{ userId: 'helen', userName: 'helen' }],
  };

  const request: AppRoleRequest = {
    pkid: 1,
    roleId: 'Admin',
    roleName: 'Administrator',
    permissionLevel: 1,
    description: null,
    userIds: ['helen'],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AppRoleService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses the API url from the environment file', () => {
    expect(base).toBe('http://localhost:5000/api/app-roles');
  });

  it('getAll() GETs /app-roles', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([role]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([role]);
  });

  it('query() POSTs the filter to /app-roles/query', () => {
    const filter = { keyword: 'adm', permissionLevelFrom: 1, permissionLevelTo: null };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([role]);
  });

  it('get() GETs /app-roles/{pkid}', () => {
    service.get(1).subscribe((r) => expect(r.roleId).toBe('Admin'));
    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(role);
  });

  it('create() POSTs the request and returns the new pkid', () => {
    service.create(request).subscribe((res) => expect(res.pkid).toBe(5));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush({ pkid: 5 });
  });

  it('update() PUTs to /app-roles with pkid in the body', () => {
    service.update(request).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(1);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /app-roles/{pkid}', () => {
    service.delete(3).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
