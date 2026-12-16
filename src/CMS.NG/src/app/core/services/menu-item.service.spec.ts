import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { MenuItemService } from './menu-item.service';
import { MenuItemRequest } from '../models/menu-item.model';

describe('MenuItemService', () => {
  let service: MenuItemService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(MenuItemService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const request: MenuItemRequest = {
    pkid: 7,
    parentId: 1,
    labelEn: 'Menu editor',
    labelZh: '選單編輯',
    route: '/menu-items',
    icon: 'pi pi-bars',
    sortOrder: 4,
    isActive: true,
  };

  it('getAll() GETs the menu-items collection', () => {
    service.getAll().subscribe();
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/menu-items')).flush([]);
  });

  it('get() GETs one item by pkid', () => {
    service.get(7).subscribe();
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/menu-items/7')).flush({});
  });

  it('create() POSTs the body to the collection', () => {
    service.create(request).subscribe();
    const req = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/menu-items'));
    expect(req.request.body).toEqual(request);
    req.flush({ pkid: 7 });
  });

  it('update() PUTs to the item URL taken from the request pkid', () => {
    service.update(request).subscribe();
    const req = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/menu-items/7'));
    expect(req.request.body).toEqual(request);
    req.flush(null);
  });

  it('delete() DELETEs the item by pkid', () => {
    service.delete(7).subscribe();
    http.expectOne((r) => r.method === 'DELETE' && r.url.endsWith('/menu-items/7')).flush(null);
  });
});
