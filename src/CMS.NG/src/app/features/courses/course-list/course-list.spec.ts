import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CourseList, FILTERS_KEY, PAGE_KEY, SORT_KEY } from './course-list';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { Course } from '../../../core/models/course.model';

describe('CourseList', () => {
  let fixture: ComponentFixture<CourseList>;
  let component: CourseList;
  let service: jasmine.SpyObj<CourseService>;
  let lookups: jasmine.SpyObj<LookupService>;

  const rows = [
    makeRow(2, 'DA201', 5),
    makeRow(1, 'CS101', 10),
  ] as Course[];

  function makeRow(pkid: number, courseId: string, displayOrder: number): Course {
    return {
      pkid,
      title: `課程 ${courseId}`,
      officialTitle: null,
      courseId,
      prodCourseId: `P-${courseId}`,
      friendlyUrl: courseId.toLowerCase(),
      displayOrder,
      partnerPkid: 1,
      courseGroupPkid: null,
      publishStatusPkid: 2,
      scheduleOn: '2026-01-01',
      scheduleOff: '2036-01-01',
      hour: 12,
      listPrice: 5000,
      learningCredit: 1.5,
      material: null,
      objective: null,
      target: null,
      prerequisites: null,
      outline: null,
      towardCertOrExam: null,
      note: null,
      otherInfo: null,
      canRepeat: true,
      partnerName: 'Alpha',
      courseGroupDescription: null,
      publishStatusDescription: '已發布',
      certificationPkids: [],
      certifications: [],
      jobCategoryPkids: [],
      jobCategories: [],
    };
  }

  async function create(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [CourseList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<CourseService>('CourseService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['partners', 'courseGroups', 'publishStatuses']);
    lookups.partners.and.returnValue(of([{ pkid: 1, name: 'Alpha' }]));
    lookups.courseGroups.and.returnValue(of([]));
    lookups.publishStatuses.and.returnValue(of([{ pkid: 2, description: '已發布' }]));
  });

  afterEach(() => sessionStorage.clear());

  it('loads rows and the dropdown lookups on init', async () => {
    await create();
    expect(service.query).toHaveBeenCalledTimes(1);
    expect(lookups.partners).toHaveBeenCalledTimes(1);
    expect(component.partners.length).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('search() persists the filters, including dates, and resets paging', async () => {
    await create();
    component.page = { first: 20, rows: 20 };
    component.filters = { ...component.filters, keyword: 'cs', scheduleOnFrom: '2026-01-01', canRepeat: false };

    component.search();

    expect(service.query).toHaveBeenCalledWith(jasmine.objectContaining({ keyword: 'cs', scheduleOnFrom: '2026-01-01', canRepeat: false }));
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).scheduleOnFrom).toBe('2026-01-01');
    expect(JSON.parse(sessionStorage.getItem(PAGE_KEY)!)).toEqual({ first: 0, rows: 20 });
    expect(component.drawerVisible()).toBeFalse();
  });

  it('restores filters, sort and page from session storage', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'da' }));
    sessionStorage.setItem(SORT_KEY, JSON.stringify({ sortField: 'title', sortOrder: -1 }));
    sessionStorage.setItem(PAGE_KEY, JSON.stringify({ first: 0, rows: 50 }));

    await create();

    expect(component.sort).toEqual({ sortField: 'title', sortOrder: -1 });
    expect(component.page.rows).toBe(50);
    expect(component.hasActiveFilters).toBeTrue();
  });

  it('dateOf() and isoOf() round-trip a yyyy-MM-dd string', async () => {
    await create();
    expect(component.isoOf(component.dateOf('2026-03-07'))).toBe('2026-03-07');
    expect(component.isoOf(null)).toBeNull();
  });

  it('resetFilters() clears the filters and session storage and reloads', async () => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ keyword: 'x' }));
    await create();

    component.resetFilters();

    expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
    expect(component.hasActiveFilters).toBeFalse();
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('confirmDelete() deletes the course after confirmation and reloads', async () => {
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
