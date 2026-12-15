import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseGroupForm } from './course-group-form';
import { CourseGroupService } from '../../../core/services/course-group.service';
import { CourseGroup } from '../../../core/models/course-group.model';

describe('CourseGroupForm', () => {
  let fixture: ComponentFixture<CourseGroupForm>;
  let component: CourseGroupForm;
  let service: jasmine.SpyObj<CourseGroupService>;
  let router: Router;

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [CourseGroupForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: CourseGroupService, useValue: service },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(CourseGroupForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<CourseGroupService>('CourseGroupService', ['get', 'create', 'update']);
  });

  it('is invalid when the description is empty', async () => {
    await create();
    component.form.patchValue({ description: '' });
    expect(component.form.controls.description.hasError('required')).toBeTrue();
  });

  it('rejects a description longer than 100 characters', async () => {
    await create();
    component.form.patchValue({ description: 'x'.repeat(101) });
    expect(component.form.controls.description.hasError('maxlength')).toBeTrue();
  });

  it('create: POSTs and navigates to the new detail page', async () => {
    service.create.and.returnValue(of({ pkid: 4 }));
    await create();
    component.form.patchValue({ description: '  資安  ' });

    component.save();

    expect(service.create).toHaveBeenCalledWith({ pkid: 0, description: '資安' });
    expect(router.navigate).toHaveBeenCalledWith(['/course-groups', 4]);
  });

  it('edit: loads the row, shows pkid read-only and PUTs with the existing pkid', async () => {
    const item: CourseGroup = { pkid: 2, description: '資料分析' };
    service.get.and.returnValue(of(item));
    service.update.and.returnValue(of(void 0));
    await create('2');

    expect(component.pkid()).toBe(2);
    expect(component.form.controls.description.value).toBe('資料分析');

    component.save();

    expect(service.update).toHaveBeenCalledWith({ pkid: 2, description: '資料分析' });
    expect(router.navigate).toHaveBeenCalledWith(['/course-groups', 2]);
  });

  it('shows the server message when the save fails', async () => {
    service.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 500, error: { message: '伺服器錯誤' } })),
    );
    await create();
    component.form.patchValue({ description: 'x' });
    const messages = TestBed.inject(MessageService);
    spyOn(messages, 'add');

    component.save();

    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: '伺服器錯誤' }));
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
