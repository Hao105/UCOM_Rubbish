import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseForm } from './course-form';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';

describe('CourseForm', () => {
  let fixture: ComponentFixture<CourseForm>;
  let component: CourseForm;
  let service: jasmine.SpyObj<CourseService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<CourseService>('CourseService', ['create', 'update', 'get']);
    service.create.and.returnValue(of({ pkid: 3 }));
    const lookups = jasmine.createSpyObj<LookupService>('LookupService',
      ['partners', 'courseGroups', 'publishStatuses', 'jobCategories']);
    lookups.partners.and.returnValue(of([{ pkid: 1, label: 'Microsoft' }]));
    lookups.courseGroups.and.returnValue(of([{ pkid: 1, label: '雲端運算' }]));
    lookups.publishStatuses.and.returnValue(of([{ pkid: 1, label: 'Published' }]));
    lookups.jobCategories.and.returnValue(of([{ pkid: 1, label: '軟體' }, { pkid: 2, label: '網路' }]));

    await TestBed.configureTestingModule({
      imports: [CourseForm],
      providers: [
        provideRowAuditStub(),
        provideRouter([{ path: "**", children: [] }]), provideNoopAnimations(), MessageService,
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  function fillValid(): void {
    component.form.patchValue({
      title: '  Docker 基礎  ', courseId: 'DK-01', prodCourseId: 'DK', friendlyUrl: 'docker',
      displayOrder: 30, partnerPkid: 1, courseGroupPkid: null, publishStatusPkid: 1,
      scheduleOn: new Date(2026, 4, 1), scheduleOff: new Date(2026, 4, 31),
      hour: 4, listPrice: 500, learningCredit: 1.5, canRepeat: true, jobCategoryPkids: [1, 2],
      officialTitle: '', material: '',
    });
  }

  it('does not call the API when required fields are empty', () => {
    component.save();
    expect(component.form.invalid).toBeTrue();
    expect(service.create).not.toHaveBeenCalled();
  });

  it('creates with ISO dates, trimmed title, blank text as null, and the n-n set', () => {
    fillValid();
    component.save();
    expect(service.create).toHaveBeenCalledWith(jasmine.objectContaining({
      pkid: 0,
      title: 'Docker 基礎',
      officialTitle: null,
      material: null,
      courseGroupPkid: null,
      scheduleOn: '2026-05-01',
      scheduleOff: '2026-05-31',
      canRepeat: true,
      jobCategoryPkids: [1, 2],
    }));
  });
});
