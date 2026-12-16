import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MenuAuthorizationService } from './menu-authorization.service';

describe('MenuAuthorizationService', () => {
  let service: MenuAuthorizationService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MenuAuthorizationService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('get() GETs the role\'s grants by roleId', () => {
    service.get('Admin').subscribe();
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/menu-authorization/Admin')).flush({ roleId: 'Admin', menuItemIds: [] });
  });

  it('save() PUTs the complete menuItemIds list for the role', () => {
    service.save('User', [3, 5]).subscribe();
    const req = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/menu-authorization/User'));
    expect(req.request.body).toEqual({ menuItemIds: [3, 5] });
    req.flush(null);
  });
});
