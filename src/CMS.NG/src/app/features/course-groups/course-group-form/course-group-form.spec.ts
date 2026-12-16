import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseGroupForm } from './course-group-form';
import { CourseGroupService } from '../../../core/services/course-group.service';

describe('CourseGroupForm', () => {
  let fixture: ComponentFixture<CourseGroupForm>;
  let component: CourseGroupForm;
  let service: jasmine.SpyObj<CourseGroupService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<CourseGroupService>('CourseGroupService', ['create', 'update', 'get']);
    service.create.and.returnValue(of({ pkid: 3 }));
    await TestBed.configureTestingModule({
      imports: [CourseGroupForm],
      providers: [
        provideRowAuditStub(),provideRouter([{ path: "**", children: [] }]), provideNoopAnimations(), MessageService, { provide: CourseGroupService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseGroupForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('requires a description and does not call the API when empty', () => {
    component.save();
    expect(component.form.invalid).toBeTrue();
    expect(service.create).not.toHaveBeenCalled();
  });

  it('creates with the trimmed description', () => {
    component.form.patchValue({ description: '  AI  ' });
    component.save();
    expect(service.create).toHaveBeenCalledWith({ pkid: 0, description: 'AI' });
  });
});
