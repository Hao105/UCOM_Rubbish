import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseForm } from './course-form';
import { Course } from '../../../core/models/course.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';

describe('CourseForm sticky toolbar', () => {
  let service: jasmine.SpyObj<CourseService>;

  beforeEach(() => {
    service = jasmine.createSpyObj<CourseService>('CourseService', ['create', 'update', 'get']);
    service.get.and.returnValue(of({
      pkid: 1, title: 'Azure', officialTitle: null, courseId: 'AZ', prodCourseId: 'AZ', friendlyUrl: 'az',
      displayOrder: 1, partnerPkid: 1, partnerName: 'Microsoft', courseGroupPkid: null, courseGroupDescription: null,
      publishStatusPkid: 1, publishStatusDescription: 'Published', scheduleOn: '2026-01-01', scheduleOff: '2026-12-31',
      hour: 8, listPrice: 1000, learningCredit: 2, material: null, objective: null, target: null, prerequisites: null,
      outline: null, towardCertOrExam: null, note: null, otherInfo: null, canRepeat: true, jobCategoryPkids: [],
    } as Course));
  });

  afterEach(() => sessionStorage.clear());

  async function create(id?: string): Promise<ComponentFixture<CourseForm>> {
    const lookups = jasmine.createSpyObj<LookupService>('LookupService',
      ['partners', 'courseGroups', 'publishStatuses', 'jobCategories']);
    lookups.partners.and.returnValue(of([{ pkid: 1, label: 'Microsoft' }]));
    lookups.courseGroups.and.returnValue(of([]));
    lookups.publishStatuses.and.returnValue(of([{ pkid: 1, label: 'Published' }]));
    lookups.jobCategories.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [CourseForm],
      providers: [
        provideRowAuditStub(),
        provideRouter([{ path: '**', children: [] }]), provideNoopAnimations(), MessageService,
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(CourseForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function expectPinnedToolbar(fixture: ComponentFixture<CourseForm>): void {
    const el = fixture.nativeElement as HTMLElement;
    const toolbar = el.querySelector('.page-header') as HTMLElement;
    expect(toolbar).not.toBeNull();
    expect(getComputedStyle(toolbar).position).toBe('sticky');
    expect(getComputedStyle(toolbar).top).toBe('0px');
    // Save and Cancel are inside the pinned toolbar, so they stay reachable from anywhere in the form.
    const labels = Array.from(toolbar.querySelectorAll('button')).map((b) => b.textContent?.trim());
    expect(labels).toEqual(jasmine.arrayContaining(['取消', '儲存']));
  }

  it('New form: the Save / Cancel toolbar is pinned to the top', async () => {
    expectPinnedToolbar(await create());
  });

  it('Edit form: the Save / Cancel toolbar is pinned to the top', async () => {
    expectPinnedToolbar(await create('1'));
  });
});
