import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { HotCourseForm } from './hot-course-form';
import { HotCourseService } from '../../../core/services/hot-course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { HotCourse } from '../../../core/models/hot-course.model';

describe('HotCourseForm', () => {
  let fixture: ComponentFixture<HotCourseForm>;
  let component: HotCourseForm;
  let service: jasmine.SpyObj<HotCourseService>;
  let lookups: jasmine.SpyObj<LookupService>;
  let router: Router;

  async function create(inputs: { id?: string; coursePkid?: string } = {}): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [HotCourseForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: HotCourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(HotCourseForm);
    component = fixture.componentInstance;
    if (inputs.id) fixture.componentRef.setInput('id', inputs.id);
    if (inputs.coursePkid) fixture.componentRef.setInput('coursePkid', inputs.coursePkid);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<HotCourseService>('HotCourseService', ['get', 'create', 'update']);
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['courses']);
    lookups.courses.and.returnValue(of([
      { pkid: 796, label: 'UAIVBD AI 開發養成班' },
      { pkid: 1171, label: 'AWTE AWS Technical Essentials' },
    ]));
  });

  it('new: requires a course and a display order, and defaults enable to on', async () => {
    await create();

    expect(component.form.controls.enable.value).toBeTrue();
    expect(component.form.controls.coursePkid.hasError('required')).toBeTrue();
    expect(component.form.controls.displayOrder.hasError('required')).toBeTrue();

    component.save();

    expect(service.create).not.toHaveBeenCalled();
    expect(component.isInvalid('coursePkid')).toBeTrue();
  });

  it('rejects a negative display order', async () => {
    await create();
    component.form.patchValue({ displayOrder: -1 });
    expect(component.form.controls.displayOrder.hasError('min')).toBeTrue();
  });

  it('new with ?coursePkid= preselects the course', async () => {
    await create({ coursePkid: '1171' });
    expect(component.form.controls.coursePkid.value).toBe(1171);
  });

  it('create: POSTs and navigates to the new detail page', async () => {
    service.create.and.returnValue(of({ pkid: 11 }));
    await create();
    component.form.patchValue({ coursePkid: 796, displayOrder: 5, enable: false });

    component.save();

    expect(service.create).toHaveBeenCalledWith({ pkid: 0, displayOrder: 5, coursePkid: 796, enable: false });
    expect(router.navigate).toHaveBeenCalledWith(['/hot-courses', 11]);
  });

  it('edit: loads the row, shows pkid read-only and PUTs with the existing pkid', async () => {
    const item: HotCourse = {
      pkid: 4, displayOrder: 40, coursePkid: 1171, enable: true, courseId: 'AWTE', courseTitle: 'AWS Technical Essentials',
    };
    service.get.and.returnValue(of(item));
    service.update.and.returnValue(of(void 0));
    await create({ id: '4' });

    expect(service.get).toHaveBeenCalledWith(4);
    expect(component.pkid()).toBe(4);
    expect(component.form.getRawValue()).toEqual({ displayOrder: 40, coursePkid: 1171, enable: true });

    component.save();

    expect(service.update).toHaveBeenCalledWith({ pkid: 4, displayOrder: 40, coursePkid: 1171, enable: true });
    expect(router.navigate).toHaveBeenCalledWith(['/hot-courses', 4]);
  });

  it('shows the server message on a 400 and stays on the form', async () => {
    service.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 400, error: { message: '找不到指定的課程' } })),
    );
    await create();
    component.form.patchValue({ coursePkid: 796, displayOrder: 1 });
    const messages = TestBed.inject(MessageService);
    spyOn(messages, 'add');

    component.save();

    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: '找不到指定的課程' }));
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
