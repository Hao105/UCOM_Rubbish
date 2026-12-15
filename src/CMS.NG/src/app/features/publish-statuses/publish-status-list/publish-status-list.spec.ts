import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { PublishStatusList, FILTERS_KEY, PAGE_KEY, SORT_KEY } from './publish-status-list';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { PublishStatus } from '../../../core/models/publish-status.model';

describe('PublishStatusList', () => {
  let fixture: ComponentFixture<PublishStatusList>;
  let component: PublishStatusList;
  let service: jasmine.SpyObj<PublishStatusService>;

  const rows: PublishStatus[] = [
    { pkid: 1, description: '草稿', isDraft: true, isPublished: false, isDiscontinued: false },
    { pkid: 2, description: '已發布', isDraft: false, isPublished: true, isDiscontinued: false },
  ];

  async function create(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [PublishStatusList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: PublishStatusService, useValue: service },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(PublishStatusList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));
  });

  afterEach(() => sessionStorage.clear());

  it('loads rows via query() on init and renders one row per status', async () => {
    await create();
    expect(service.query).toHaveBeenCalledTimes(1);
    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);
    expect(bodyRows[0].textContent).toContain('草稿');
    expect(bodyRows[1].textContent).toContain('已發布');
  });

  it('search() persists the filters and resets paging', async () => {
    await create();
    component.page = { first: 20, rows: 20 };
    component.filters = { keyword: '草', isDraft: true, isPublished: null, isDiscontinued: null };

    component.search();

    expect(service.query).toHaveBeenCalledWith({ keyword: '草', isDraft: true, isPublished: null, isDiscontinued: null });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual(component.filters);
    expect(JSON.parse(sessionStorage.getItem(PAGE_KEY)!)).toEqual({ first: 0, rows: 20 });
    expect(component.drawerVisible()).toBeFalse();
  });

  it('restores filters, sort and page from session storage', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: '發' }));
    sessionStorage.setItem(SORT_KEY, JSON.stringify({ sortField: 'description', sortOrder: -1 }));
    sessionStorage.setItem(PAGE_KEY, JSON.stringify({ first: 0, rows: 50 }));

    await create();

    expect(service.query).toHaveBeenCalledWith({ keyword: '發' });
    expect(component.sort).toEqual({ sortField: 'description', sortOrder: -1 });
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

  it('confirmDelete() deletes the status after confirmation and reloads', async () => {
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
});
