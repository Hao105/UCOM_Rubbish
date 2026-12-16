import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AppRoleForm } from './app-role-form';
import { AppRoleService } from '../../../core/services/app-role.service';
import { LookupService } from '../../../core/services/lookup.service';
import { AppRole } from '../../../core/models/app-role.model';

describe('AppRoleForm', () => {
  let fixture: ComponentFixture<AppRoleForm>;
  let component: AppRoleForm;
  let service: jasmine.SpyObj<AppRoleService>;
  let lookups: jasmine.SpyObj<LookupService>;
  let router: Router;
  let messages: MessageService;

  const role: AppRole = {
    pkid: 1,
    roleId: 'Admin',
    roleName: 'Administrator',
    permissionLevel: 1,
    description: '系統管理員',
    userCount: 1,
    users: [{ userId: 'helen', userName: 'Helen' }],
  };

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AppRoleForm],
      providers: [
        provideRowAuditStub(),
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: AppRoleService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    messages = TestBed.inject(MessageService);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(AppRoleForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AppRoleService>('AppRoleService', ['get', 'create', 'update']);
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['appUsers']);
    lookups.appUsers.and.returnValue(
      of([
        { userId: 'helen', userName: 'Helen' },
        { userId: 'jenny', userName: 'Jenny' },
      ]),
    );
  });

  describe('add mode', () => {
    beforeEach(() => create());

    it('starts empty with default permission level 100 and an editable RoleId', () => {
      expect(component.isEdit).toBeFalse();
      expect(service.get).not.toHaveBeenCalled();
      expect(component.form.getRawValue()).toEqual({
        roleId: '',
        roleName: '',
        permissionLevel: 100,
        description: '',
        userIds: [],
      });
      expect(component.form.controls.roleId.enabled).toBeTrue();
    });

    it('maps user lookups to multiselect options', () => {
      expect(component.userOptions()).toEqual([
        { userId: 'helen', label: 'Helen (helen)' },
        { userId: 'jenny', label: 'Jenny (jenny)' },
      ]);
    });

    it('does not save when required fields are missing', () => {
      component.save();
      expect(service.create).not.toHaveBeenCalled();
      expect(component.isInvalid('roleId')).toBeTrue();
      expect(component.isInvalid('roleName')).toBeTrue();
    });

    it('creates the role with trimmed values and navigates to its detail page', () => {
      service.create.and.returnValue(of({ pkid: 7 }));
      component.form.setValue({
        roleId: ' Auditor ',
        roleName: 'Auditor',
        permissionLevel: 20,
        description: '  ',
        userIds: ['jenny'],
      });

      component.save();

      expect(service.create).toHaveBeenCalledWith({
        pkid: 0,
        roleId: 'Auditor',
        roleName: 'Auditor',
        permissionLevel: 20,
        description: null,
        userIds: ['jenny'],
      });
      expect(router.navigate).toHaveBeenCalledWith(['/app-roles', 7]);
    });

    it('shows the server message when the RoleId already exists (409)', () => {
      const add = spyOn(messages, 'add');
      service.create.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 409, error: { message: '角色代碼「Admin」已存在' } })),
      );
      component.form.patchValue({ roleId: 'Admin', roleName: 'x' });

      component.save();

      expect(add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: '角色代碼「Admin」已存在' }));
      expect(router.navigate).not.toHaveBeenCalled();
      expect(component.saving()).toBeFalse();
    });

    it('cancel() returns to the list', () => {
      component.cancel();
      expect(router.navigate).toHaveBeenCalledWith(['/app-roles']);
    });
  });

  describe('edit mode', () => {
    beforeEach(async () => {
      service.get.and.returnValue(of(role));
      await create('1');
    });

    it('loads the role and lookups in parallel and patches the form', () => {
      expect(service.get).toHaveBeenCalledWith(1);
      expect(lookups.appUsers).toHaveBeenCalled();
      expect(component.form.getRawValue()).toEqual({
        roleId: 'Admin',
        roleName: 'Administrator',
        permissionLevel: 1,
        description: '系統管理員',
        userIds: ['helen'],
      });
    });

    it('makes RoleId read-only', () => {
      expect(component.form.controls.roleId.disabled).toBeTrue();
      const input: HTMLInputElement = fixture.nativeElement.querySelector('#roleId');
      expect(input.disabled).toBeTrue();
    });

    it('updates the role with pkid in the request body', () => {
      service.update.and.returnValue(of(void 0));
      component.form.patchValue({ roleName: 'Super Admin', userIds: ['helen', 'jenny'] });

      component.save();

      expect(service.update).toHaveBeenCalledWith({
        pkid: 1,
        roleId: 'Admin',
        roleName: 'Super Admin',
        permissionLevel: 1,
        description: '系統管理員',
        userIds: ['helen', 'jenny'],
      });
      expect(router.navigate).toHaveBeenCalledWith(['/app-roles', 1]);
    });

    it('cancel() returns to the detail page', () => {
      component.cancel();
      expect(router.navigate).toHaveBeenCalledWith(['/app-roles', '1']);
    });
  });
});
