import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PartnerList, FILTERS_KEY, PAGE_KEY, SORT_KEY } from './partner-list';
import { PartnerService } from '../../../core/services/partner.service';
import { Partner } from '../../../core/models/partner.model';

describe('PartnerList', () => {
  let fixture: ComponentFixture<PartnerList>;
  let component: PartnerList;
  let service: jasmine.SpyObj<PartnerService>;

  const rows: Partner[] = [
    { pkid: 3, name: 'Gamma', appKey: 'GAMMA', nameOnPartnerMenu: 'Gamma 合作', nameOnCourseDetailPage: 'Gamma', displayOrder: 5, imageFilename: null },
    { pkid: 1, name: 'Alpha', appKey: 'ALPHA', nameOnPartnerMenu: 'Alpha 合作', nameOnCourseDetailPage: 'Alpha', displayOrder: 10, imageFilename: null },
  ];

  async function create(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [PartnerList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: PartnerService, useValue: service },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PartnerList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<PartnerService>('PartnerService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));
  });

  afterEach(() => sessionStorage.clear());

  it('loads rows via query() on init and renders one row per partner', async () => {
    await create();
    expect(service.query).toHaveBeenCalledTimes(1);
    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);
    expect(bodyRows[0].textContent).toContain('Gamma');
  });

  it('search() persists the keyword and resets paging', async () => {
    await create();
    component.page = { first: 20, rows: 20 };
    component.filters = { keyword: 'alp' };

    component.search();

    expect(service.query).toHaveBeenCalledWith({ keyword: 'alp' });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual({ keyword: 'alp' });
    expect(JSON.parse(sessionStorage.getItem(PAGE_KEY)!)).toEqual({ first: 0, rows: 20 });
    expect(component.drawerVisible()).toBeFalse();
  });

  it('restores filters, sort and page from session storage', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'gam' }));
    sessionStorage.setItem(SORT_KEY, JSON.stringify({ sortField: 'name', sortOrder: -1 }));
    sessionStorage.setItem(PAGE_KEY, JSON.stringify({ first: 0, rows: 50 }));

    await create();

    expect(service.query).toHaveBeenCalledWith({ keyword: 'gam' });
    expect(component.sort).toEqual({ sortField: 'name', sortOrder: -1 });
    expect(component.page.rows).toBe(50);
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('resetFilters() clears the keyword and session storage and reloads', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'x' }));
    await create();

    component.resetFilters();

    expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
    expect(component.hasActiveFilters).toBeFalse();
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('confirmDelete() deletes the partner after confirmation and reloads', async () => {
    await create();
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((c) => {
      c.accept?.();
      return confirm;
    });

    component.confirmDelete(rows[1]);

    expect(service.delete).toHaveBeenCalledWith(1);
    expect(service.query).toHaveBeenCalledTimes(2);
  });
});
