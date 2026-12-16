import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseList, FILTERS_KEY } from './course-list';
import { Course } from '../../../core/models/course.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';

function row(pkid: number, title: string): Course {
  return {
    pkid, title, officialTitle: null, courseId: 'C' + pkid, prodCourseId: 'P' + pkid, friendlyUrl: 'u' + pkid,
    displayOrder: pkid, partnerPkid: 1, partnerName: 'Microsoft', courseGroupPkid: null, courseGroupDescription: null,
    publishStatusPkid: 1, publishStatusDescription: 'Published', scheduleOn: '2026-01-01', scheduleOff: '2026-12-31',
    hour: 8, listPrice: 1000, learningCredit: 2, material: null, objective: null, target: null, prerequisites: null,
    outline: null, towardCertOrExam: null, note: null, otherInfo: null, canRepeat: true, jobCategoryPkids: [],
  };
}

describe('CourseList', () => {
  let fixture: ComponentFixture<CourseList>;
  let component: CourseList;
  let service: jasmine.SpyObj<CourseService>;

  beforeEach(async () => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<CourseService>('CourseService', ['query', 'delete']);
    service.query.and.returnValue(of([row(1, 'Azure 入門'), row(2, 'Kubernetes 實戰')]));
    const lookups = jasmine.createSpyObj<LookupService>('LookupService',
      ['partners', 'courseGroups', 'publishStatuses', 'jobCategories']);
    lookups.partners.and.returnValue(of([{ pkid: 1, label: 'Microsoft' }]));
    lookups.courseGroups.and.returnValue(of([]));
    lookups.publishStatuses.and.returnValue(of([{ pkid: 1, label: 'Published' }]));
    lookups.jobCategories.and.returnValue(of([{ pkid: 1, label: '軟體' }]));

    await TestBed.configureTestingModule({
      imports: [CourseList],
      providers: [
        provideRouter([]), provideNoopAnimations(), MessageService,
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('renders one row per course', () => {
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('search() sends an unchecked canRepeat as null and blank keyword as null', () => {
    component.filters = { ...component.filters, keyword: '   ', canRepeat: false };
    component.search();
    const sent = service.query.calls.mostRecent().args[0];
    expect(sent.keyword).toBeNull();
    expect(sent.canRepeat).toBeNull();
  });

  it('search() persists filters to sessionStorage', () => {
    component.filters = { ...component.filters, partnerPkid: 1, canRepeat: true };
    component.search();
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).partnerPkid).toBe(1);
  });

  it('setDate() stores an ISO date string', () => {
    component.setDate('scheduleOnFrom', new Date(2026, 2, 5));
    expect(component.filters.scheduleOnFrom).toBe('2026-03-05');
  });
});
