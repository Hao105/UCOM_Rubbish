import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AppUserForm } from './app-user-form';
import { AppUserService } from '../../../core/services/app-user.service';
import { LookupService } from '../../../core/services/lookup.service';
import { AppUser } from '../../../core/models/app-user.model';

describe('AppUserForm', () => {
  let fixture: ComponentFixture<AppUserForm>;
  let component: AppUserForm;
  let service: jasmine.SpyObj<AppUserService>;
  let lookups: jasmine.SpyObj<LookupService>;
  let router: Router;

  const user: AppUser = {
    pkid: 1,
    userId: 'helen',
    userName: 'Helen',
    isActive: false,
    passwordUpdatedTime: null,
    roleCount: 1,
    roles: [{ pkid: 1, roleId: 'Admin', roleName: 'Administrator' }],
  };

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppUserForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: AppUserService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(AppUserForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AppUserService>('AppUserService', ['get', 'create', 'update']);
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['appRoles']);
    lookups.appRoles.and.returnValue(
      of([
        { pkid: 1, roleId: 'Admin', roleName: 'Administrator' },
        { pkid: 2, roleId: 'User', roleName: 'User' },
      ]),
    );
  });

  describe('add mode', () => {
    beforeEach(() => create());

    it('starts empty and active, with no password field', () => {
      expect(component.form.getRawValue()).toEqual({ userId: '', userName: '', isActive: true, roleIds: [] });
      expect(fixture.nativeElement.querySelector('input[type="password"]')).toBeNull();
      expect(fixture.nativeElement.textContent).toContain('新使用者將使用系統預設密碼');
    });

    it('does not save when required fields are missing or blank', () => {
      component.form.patchValue({ userName: '   ' });
      component.save();
      expect(service.create).not.toHaveBeenCalled();
      expect(component.isInvalid('userId')).toBeTrue();
      expect(component.isInvalid('userName')).toBeTrue();
    });

    it('creates the user with trimmed values and navigates to its detail page', () => {
      service.create.and.returnValue(of({ pkid: 7 }));
      component.form.setValue({ userId: ' amy ', userName: ' Amy ', isActive: true, roleIds: ['User'] });

      component.save();

      // Exact match: nothing password-related is sent.
      expect(service.create).toHaveBeenCalledWith({
        pkid: 0, userId: 'amy', userName: 'Amy', isActive: true, roleIds: ['User'],
      });
      expect(router.navigate).toHaveBeenCalledWith(['/app-users', 7]);
    });

    for (const status of [409, 500]) {
      it(`shows the server message on ${status}`, () => {
        const add = spyOn(TestBed.inject(MessageService), 'add');
        service.create.and.returnValue(
          throwError(() => new HttpErrorResponse({ status, error: { message: 'server says' } })),
        );
        component.form.patchValue({ userId: 'helen', userName: 'x' });

        component.save();

        expect(add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: 'server says' }));
        expect(router.navigate).not.toHaveBeenCalled();
        expect(component.saving()).toBeFalse();
      });
    }

    it('cancel() returns to the list', () => {
      component.cancel();
      expect(router.navigate).toHaveBeenCalledWith(['/app-users']);
    });
  });

  describe('edit mode', () => {
    beforeEach(async () => {
      service.get.and.returnValue(of(user));
      await create('1');
    });

    it('loads the user, patches the form and makes UserId read-only', () => {
      expect(service.get).toHaveBeenCalledWith(1);
      expect(component.form.getRawValue()).toEqual({
        userId: 'helen', userName: 'Helen', isActive: false, roleIds: ['Admin'],
      });
      expect(fixture.nativeElement.querySelector('#userId').disabled).toBeTrue();
    });

    it('updates the user with pkid in the request body', () => {
      service.update.and.returnValue(of(void 0));
      component.form.patchValue({ userName: 'Helen Wu', roleIds: ['Admin', 'User'] });

      component.save();

      expect(service.update).toHaveBeenCalledWith({
        pkid: 1, userId: 'helen', userName: 'Helen Wu', isActive: false, roleIds: ['Admin', 'User'],
      });
      expect(router.navigate).toHaveBeenCalledWith(['/app-users', 1]);
    });

    it('cancel() returns to the detail page', () => {
      component.cancel();
      expect(router.navigate).toHaveBeenCalledWith(['/app-users', '1']);
    });
  });
});
