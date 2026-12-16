import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { HotCourseList, FILTERS_KEY, PAGE_KEY, SORT_KEY } from './hot-course-list';
import { HotCourseService } from '../../../core/services/hot-course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { HotCourse } from '../../../core/models/hot-course.model';

describe('HotCourseList', () => {
  let fixture: ComponentFixture<HotCourseList>;
  let component: HotCourseList;
  let service: jasmine.SpyObj<HotCourseService>;
  let lookups: jasmine.SpyObj<LookupService>;

  const rows: HotCourse[] = [
    { pkid: 2, displayOrder: 20, coursePkid: 796, enable: true, courseId: 'UAIVBD', courseTitle: 'AI 開發養成班' },
    { pkid: 4, displayOrder: 40, coursePkid: 1171, enable: false, courseId: 'AWTE', courseTitle: 'AWS Technical Essentials' },
  ];

  async function create(coursePkid?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [HotCourseList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: HotCourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(HotCourseList);
    component = fixture.componentInstance;
    if (coursePkid) fixture.componentRef.setInput('coursePkid', coursePkid);
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<HotCourseService>('HotCourseService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['courses']);
    lookups.courses.and.returnValue(of([{ pkid: 796, label: 'UAIVBD AI 開發養成班' }]));
  });

  afterEach(() => sessionStorage.clear());

  it('loads rows and the course lookup on init, one table row per hot course', async () => {
    await create();
    expect(service.query).toHaveBeenCalledTimes(1);
    expect(lookups.courses).toHaveBeenCalledTimes(1);
    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);
    expect(bodyRows[1].textContent).toContain('AWTE');
    expect(bodyRows[1].textContent).toContain('停用');
  });

  it('?coursePkid= overrides the saved filter and is persisted', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'old', coursePkid: null, enable: true }));

    await create('796');

    expect(service.query).toHaveBeenCalledWith({ keyword: null, coursePkid: 796, enable: null });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).coursePkid).toBe(796);
    expect(component.newQueryParams).toEqual({ coursePkid: 796 });
  });

  it('search() persists the filters and resets paging', async () => {
    await create();
    component.page = { first: 20, rows: 20 };
    component.filters = { keyword: 'AWS', coursePkid: null, enable: true };

    component.search();

    expect(service.query).toHaveBeenCalledWith({ keyword: 'AWS', coursePkid: null, enable: true });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual({ keyword: 'AWS', coursePkid: null, enable: true });
    expect(JSON.parse(sessionStorage.getItem(PAGE_KEY)!)).toEqual({ first: 0, rows: 20 });
    expect(component.drawerVisible()).toBeFalse();
  });

  it('restores filters, sort and page from session storage', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: null, coursePkid: null, enable: false }));
    sessionStorage.setItem(SORT_KEY, JSON.stringify({ sortField: 'courseId', sortOrder: -1 }));
    sessionStorage.setItem(PAGE_KEY, JSON.stringify({ first: 0, rows: 50 }));

    await create();

    expect(service.query).toHaveBeenCalledWith({ keyword: null, coursePkid: null, enable: false });
    expect(component.sort).toEqual({ sortField: 'courseId', sortOrder: -1 });
    expect(component.page.rows).toBe(50);
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('resetFilters() clears filters and session storage and reloads', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'x', coursePkid: 796, enable: null }));
    await create();

    component.resetFilters();

    expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
    expect(component.hasActiveFilters).toBeFalse();
    expect(component.newQueryParams).toBeNull();
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('confirmDelete() deletes the row after confirmation and reloads', async () => {
    await create();
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((c) => {
      c.accept?.();
      return confirm;
    });

    component.confirmDelete(rows[1]);

    expect(service.delete).toHaveBeenCalledWith(4);
    expect(service.query).toHaveBeenCalledTimes(2);
  });
});
