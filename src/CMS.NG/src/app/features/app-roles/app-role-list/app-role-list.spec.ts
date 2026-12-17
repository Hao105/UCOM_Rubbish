import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AppRoleList, FILTERS_KEY, PAGE_KEY, SORT_KEY } from './app-role-list';
import { AppRoleService } from '../../../core/services/app-role.service';
import { AppRole } from '../../../core/models/app-role.model';

describe('AppRoleList', () => {
  let fixture: ComponentFixture<AppRoleList>;
  let component: AppRoleList;
  let service: jasmine.SpyObj<AppRoleService>;

  const rows: AppRole[] = [
    { pkid: 1, roleId: 'Admin', roleName: 'Administrator', permissionLevel: 1, description: '系統管理員', userCount: 3, users: [] },
    { pkid: 2, roleId: 'User', roleName: 'User', permissionLevel: 100, description: '一般使用者', userCount: 9, users: [] },
  ];

  async function create(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppRoleList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: AppRoleService, useValue: service },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppRoleList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<AppRoleService>('AppRoleService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));
  });

  afterEach(() => sessionStorage.clear());

  it('loads roles via query() on init and renders one row per role', async () => {
    await create();
    expect(service.query).toHaveBeenCalledTimes(1);
    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);
    expect(bodyRows[0].textContent).toContain('Admin');
    expect(bodyRows[1].textContent).toContain('一般使用者');
  });

  it('search() sends filters, persists them to session storage and resets paging', async () => {
    await create();
    component.page = { first: 20, rows: 20 };
    component.filters = { keyword: 'adm', permissionLevelFrom: 1, permissionLevelTo: 50 };

    component.search();

    expect(service.query).toHaveBeenCalledWith({ keyword: 'adm', permissionLevelFrom: 1, permissionLevelTo: 50 });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual(component.filters);
    expect(JSON.parse(sessionStorage.getItem(PAGE_KEY)!)).toEqual({ first: 0, rows: 20 });
    expect(component.drawerVisible()).toBeFalse();
  });

  it('restores filters, sort and page from session storage', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'user' }));
    sessionStorage.setItem(SORT_KEY, JSON.stringify({ sortField: 'permissionLevel', sortOrder: -1 }));
    sessionStorage.setItem(PAGE_KEY, JSON.stringify({ first: 0, rows: 50 }));

    await create();

    expect(service.query).toHaveBeenCalledWith({ keyword: 'user' });
    expect(component.sort).toEqual({ sortField: 'permissionLevel', sortOrder: -1 });
    expect(component.page.rows).toBe(50);
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('resetFilters() clears filters and session storage and reloads', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'x' }));
    await create();

    component.resetFilters();

    expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
    expect(component.hasActiveFilters).toBeFalse();
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('onSort() persists the sort state', async () => {
    await create();
    component.onSort({ field: 'roleName', order: -1 });
    expect(JSON.parse(sessionStorage.getItem(SORT_KEY)!)).toEqual({ sortField: 'roleName', sortOrder: -1 });
  });

  it('confirmDelete() deletes the role after confirmation and reloads', async () => {
    await create();
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((c) => {
      c.accept?.();
      return confirm;
    });

    component.confirmDelete(rows[1]);

    expect(service.delete).toHaveBeenCalledWith(2);
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('shows the server message when the role is still in use (409)', async () => {
    await create();
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((c) => {
      c.accept?.();
      return confirm;
    });
    const add = spyOn(TestBed.inject(MessageService), 'add');
    service.delete.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: '此角色仍有選單授權，無法刪除。' } })),
    );

    component.confirmDelete(rows[0]);

    expect(add).toHaveBeenCalledOnceWith(
      jasmine.objectContaining({ severity: 'error', detail: '此角色仍有選單授權，無法刪除。' }),
    );
    expect(service.query).toHaveBeenCalledTimes(1);
  });
});
