import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AppUserForm } from './app-user-form';
import { AppUserService } from '../../../core/services/app-user.service';

describe('AppUserForm', () => {
  let fixture: ComponentFixture<AppUserForm>;
  let component: AppUserForm;
  let service: jasmine.SpyObj<AppUserService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<AppUserService>('AppUserService', ['create', 'update', 'get']);
    service.create.and.returnValue(of({ userId: 'erin' }));
    await TestBed.configureTestingModule({
      imports: [AppUserForm],
      providers: [provideRouter([]), provideNoopAnimations(), MessageService, { provide: AppUserService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(AppUserForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('has no password control at all', () => {
    expect(component.form.contains('password')).toBeFalse();
    expect(component.form.contains('passwordHash')).toBeFalse();
    expect(Object.keys(component.form.controls)).toEqual(['userId', 'userName', 'isActive']);
  });

  it('does not call the API when required fields are empty', () => {
    component.save();
    expect(service.create).not.toHaveBeenCalled();
  });

  it('creates with only userId, userName and isActive', () => {
    component.form.patchValue({ userId: ' erin ', userName: 'Erin' });
    component.save();
    expect(service.create).toHaveBeenCalledWith({ userId: 'erin', userName: 'Erin', isActive: true });
  });
});
