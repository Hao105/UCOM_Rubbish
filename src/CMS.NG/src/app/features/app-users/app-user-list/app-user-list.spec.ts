import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AppUserList, FILTERS_KEY, PAGE_KEY, SORT_KEY } from './app-user-list';
import { AppUserService } from '../../../core/services/app-user.service';
import { LookupService } from '../../../core/services/lookup.service';
import { AppUser } from '../../../core/models/app-user.model';

describe('AppUserList', () => {
  let fixture: ComponentFixture<AppUserList>;
  let component: AppUserList;
  let service: jasmine.SpyObj<AppUserService>;
  let lookups: jasmine.SpyObj<LookupService>;

  const rows: AppUser[] = [
    { pkid: 1, userId: 'helen', userName: 'Helen', isActive: true, passwordUpdatedTime: '2026-03-10T04:00:00', roleCount: 2, roles: [] },
    { pkid: 2, userId: 'miles<b>x</b>', userName: 'Miles', isActive: false, passwordUpdatedTime: null, roleCount: 0, roles: [] },
  ];

  async function create(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppUserList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: AppUserService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AppUserList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<AppUserService>('AppUserService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['appRoles']);
    lookups.appRoles.and.returnValue(of([{ pkid: 1, roleId: 'Admin', roleName: 'Administrator' }]));
  });

  afterEach(() => sessionStorage.clear());

  it('loads users on init, sorted by userId, and renders one row per user', async () => {
    await create();
    expect(service.query).toHaveBeenCalledTimes(1);
    expect(component.sort).toEqual({ sortField: 'userId', sortOrder: 1 });
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
    const text = fixture.nativeElement.querySelector('tbody').textContent;
    expect(text).toContain('helen');
    expect(text).toContain('✓');
    expect(text).toContain('2026-03-10');
    expect(component.roleOptions()).toEqual([{ roleId: 'Admin', label: 'Administrator (Admin)' }]);
  });

  it('search() sends filters with local ISO dates, persists them and resets paging', async () => {
    await create();
    component.page = { first: 20, rows: 20 };
    component.filters = { keyword: 'hel', isActive: false, roleId: 'Admin' };
    component.updatedFrom = new Date(2026, 2, 1);
    component.updatedTo = new Date(2026, 2, 31);

    component.search();

    const expected = {
      keyword: 'hel', isActive: false, roleId: 'Admin',
      passwordUpdatedFrom: '2026-03-01', passwordUpdatedTo: '2026-03-31',
    };
    expect(service.query.calls.mostRecent().args[0]).toEqual(expected);
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual(expected);
    expect(JSON.parse(sessionStorage.getItem(PAGE_KEY)!)).toEqual({ first: 0, rows: 20 });
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('restores filters, sort and page from session storage', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ isActive: false, passwordUpdatedFrom: '2026-03-01' }));
    sessionStorage.setItem(SORT_KEY, JSON.stringify({ sortField: 'userName', sortOrder: -1 }));
    sessionStorage.setItem(PAGE_KEY, JSON.stringify({ first: 0, rows: 50 }));

    await create();

    expect(service.query).toHaveBeenCalledWith({ isActive: false, passwordUpdatedFrom: '2026-03-01' });
    expect(component.updatedFrom).toEqual(new Date(2026, 2, 1));
    expect(component.sort).toEqual({ sortField: 'userName', sortOrder: -1 });
    expect(component.page.rows).toBe(50);
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('resetFilters() clears filters, dates and session storage and reloads', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ passwordUpdatedTo: '2026-03-01' }));
    await create();

    component.resetFilters();

    expect(component.updatedTo).toBeNull();
    expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
    expect(component.hasActiveFilters).toBeFalse();
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('confirmDelete() shows pkid and the escaped userId, then deletes and reloads', async () => {
    await create();
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    let message = '';
    spyOn(confirm, 'confirm').and.callFake((c) => {
      message = c.message!;
      c.accept?.();
      return confirm;
    });

    component.confirmDelete(rows[1]);

    expect(message).toContain('<b>2</b>');
    expect(message).not.toContain('<b>x</b>');
    expect(service.delete).toHaveBeenCalledWith(2);
    expect(service.query).toHaveBeenCalledTimes(2);
  });
});
