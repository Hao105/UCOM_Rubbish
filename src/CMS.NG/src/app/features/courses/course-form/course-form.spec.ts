import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseForm } from './course-form';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { Course } from '../../../core/models/course.model';

describe('CourseForm', () => {
  let fixture: ComponentFixture<CourseForm>;
  let component: CourseForm;
  let service: jasmine.SpyObj<CourseService>;
  let lookups: jasmine.SpyObj<LookupService>;
  let router: Router;

  const existing: Course = {
    pkid: 1,
    title: 'C# 入門',
    officialTitle: null,
    courseId: 'CS101',
    prodCourseId: 'P-CS101',
    friendlyUrl: 'csharp-intro',
    displayOrder: 10,
    partnerPkid: 1,
    courseGroupPkid: null,
    publishStatusPkid: 2,
    scheduleOn: '2026-01-01',
    scheduleOff: '2030-06-30',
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
    certificationPkids: [1],
    certifications: [{ pkid: 1, label: 'Cert A (Alpha)' }],
    jobCategoryPkids: [1],
    jobCategories: [{ pkid: 1, description: '軟體工程師' }],
  };

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [CourseForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(CourseForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  /** Fills every required field with valid values. */
  function fillValid(): void {
    component.form.patchValue({
      title: '新課程',
      courseId: 'NEW1',
      prodCourseId: 'P-NEW1',
      friendlyUrl: 'new-course',
      displayOrder: 20,
      partnerPkid: 1,
      publishStatusPkid: 2,
      scheduleOn: new Date(2026, 4, 1),
      hour: 16,
      listPrice: 4000,
      learningCredit: 1,
    });
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<CourseService>('CourseService', ['get', 'create', 'update']);
    lookups = jasmine.createSpyObj<LookupService>('LookupService', [
      'partners', 'courseGroups', 'publishStatuses', 'certifications', 'jobCategories',
    ]);
    lookups.partners.and.returnValue(of([{ pkid: 1, name: 'Alpha' }]));
    lookups.courseGroups.and.returnValue(of([]));
    lookups.publishStatuses.and.returnValue(of([{ pkid: 2, description: '已發布' }]));
    lookups.certifications.and.returnValue(of([{ pkid: 1, label: 'Cert A (Alpha)' }]));
    lookups.jobCategories.and.returnValue(of([{ pkid: 1, description: '軟體工程師' }]));
  });

  it('is invalid when required fields are empty', async () => {
    await create();
    expect(component.form.invalid).toBeTrue();
    expect(component.form.controls.title.hasError('required')).toBeTrue();
    expect(component.form.controls.scheduleOn.hasError('required')).toBeTrue();
    expect(component.form.controls.partnerPkid.hasError('required')).toBeTrue();
  });

  it('defaults ScheduleOff to ScheduleOn + 10 years when ScheduleOn changes', async () => {
    await create();
    component.form.controls.scheduleOn.setValue(new Date(2026, 0, 1));
    const iso = `${component.form.controls.scheduleOff.value!.getFullYear()}`;
    expect(iso).toBe('2036');
  });

  it('create: POSTs the request with pkid 0 and navigates to the new detail page', async () => {
    service.create.and.returnValue(of({ pkid: 7 }));
    await create();
    fillValid();

    component.save();

    expect(service.create).toHaveBeenCalledTimes(1);
    const body = service.create.calls.mostRecent().args[0];
    expect(body.pkid).toBe(0);
    expect(body.courseId).toBe('NEW1');
    expect(body.scheduleOn).toBe('2026-05-01');
    expect(body.scheduleOff).toBe('2036-05-01');
    expect(body.officialTitle).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/courses', 7]);
  });

  it('edit: loads the row, keeps the loaded ScheduleOff and PUTs with the existing pkid', async () => {
    service.get.and.returnValue(of(existing));
    service.update.and.returnValue(of(void 0));
    await create('1');

    expect(component.pkid()).toBe(1);
    expect(component.form.controls.scheduleOff.value!.getFullYear()).toBe(2030);

    component.save();

    expect(service.update).toHaveBeenCalledWith(jasmine.objectContaining({ pkid: 1, scheduleOff: '2030-06-30' }));
    expect(router.navigate).toHaveBeenCalledWith(['/courses', 1]);
  });

  it('shows the server message when the save fails', async () => {
    service.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: '資料有誤' } })),
    );
    await create();
    fillValid();
    const messages = TestBed.inject(MessageService);
    spyOn(messages, 'add');

    component.save();

    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: '資料有誤' }));
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
