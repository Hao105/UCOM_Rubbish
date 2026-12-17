import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { Subject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { MenuAuthorizationPage } from './menu-authorization';
import { AppRoleService } from '../../../core/services/app-role.service';
import { MenuItemService } from '../../../core/services/menu-item.service';
import { MenuAuthorizationService } from '../../../core/services/menu-authorization.service';
import { MenuAuthorization } from '../../../core/models/menu-authorization.model';
import { AppRole } from '../../../core/models/app-role.model';
import { MenuItem } from '../../../core/models/menu-item.model';

describe('MenuAuthorizationPage', () => {
  let fixture: ComponentFixture<MenuAuthorizationPage>;
  let component: MenuAuthorizationPage;
  let roles: jasmine.SpyObj<AppRoleService>;
  let items: jasmine.SpyObj<MenuItemService>;
  let grants: jasmine.SpyObj<MenuAuthorizationService>;

  const roleRows = [
    { pkid: 1, roleId: 'Admin', roleName: 'Admin' },
    { pkid: 2, roleId: 'User', roleName: 'User' },
  ] as AppRole[];

  const menuRows: MenuItem[] = [
    { pkid: 1, parentId: null, labelEn: 'Admin', labelZh: '系統管理', route: null, icon: null, sortOrder: 10, isActive: true },
    { pkid: 2, parentId: 1, labelEn: 'AppRole', labelZh: '角色', route: '/app-roles', icon: null, sortOrder: 1, isActive: true },
    { pkid: 3, parentId: 1, labelEn: 'AppUser', labelZh: '使用者', route: '/app-users', icon: null, sortOrder: 2, isActive: true },
    { pkid: 4, parentId: null, labelEn: 'Course', labelZh: '課程管理', route: null, icon: null, sortOrder: 20, isActive: true },
    { pkid: 5, parentId: 4, labelEn: 'Partner', labelZh: '原廠', route: '/partners', icon: null, sortOrder: 1, isActive: false },
    { pkid: 6, parentId: null, labelEn: 'Empty', labelZh: '空群組', route: null, icon: null, sortOrder: 30, isActive: true },
  ];

  const el = () => fixture.nativeElement as HTMLElement;
  const boxes = () => Array.from(el().querySelectorAll<HTMLInputElement>('input[type=checkbox]'));
  const button = (label: string) =>
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(label));
  const roleSelectDisabled = () => !!el().querySelector('p-select.p-disabled, p-select .p-disabled');

  /** Renders, lets ngModel write its values, and renders again. */
  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    roles = jasmine.createSpyObj<AppRoleService>('AppRoleService', ['getAll']);
    roles.getAll.and.returnValue(of(roleRows));
    items = jasmine.createSpyObj<MenuItemService>('MenuItemService', ['getAll']);
    items.getAll.and.returnValue(of(menuRows));
    grants = jasmine.createSpyObj<MenuAuthorizationService>('MenuAuthorizationService', ['get', 'save']);
    grants.get.and.returnValue(of({ roleId: 'User', menuItemIds: [3] }));
    grants.save.and.returnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [MenuAuthorizationPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: AppRoleService, useValue: roles },
        { provide: MenuItemService, useValue: items },
        { provide: MenuAuthorizationService, useValue: grants },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MenuAuthorizationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('loads roles and menu items on init', () => {
    expect(roles.getAll).toHaveBeenCalled();
    expect(items.getAll).toHaveBeenCalled();
  });

  it('lists only leaves, under their group, and skips groups with no leaves', () => {
    const groups = component.groups();
    expect(groups.map((g) => g.group.labelEn)).toEqual(['Admin', 'Course']);
    expect(groups[0].leaves.map((l) => l.labelEn)).toEqual(['AppRole', 'AppUser']);
  });

  it('shows an error when roles or menu items cannot be loaded', () => {
    const add = spyOn(TestBed.inject(MessageService), 'add');
    items.getAll.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

    component.ngOnInit();

    expect(add).toHaveBeenCalledOnceWith(jasmine.objectContaining({ severity: 'error', summary: '載入失敗' }));
  });

  it('explains that several roles give the union, and when a change applies', () => {
    const hint = el().querySelector('.hint')?.textContent ?? '';
    expect(hint).toContain('聯集');
    expect(hint).toContain('下次登入');
  });

  it('renders no checklist and a disabled save button before a role is chosen', () => {
    expect(boxes().length).toBe(0);
    expect(button('儲存')!.disabled).toBeTrue();
  });

  it('renders one checkbox per leaf, checked when granted, and enables save once loaded', async () => {
    component.selectRole('User');
    await settle();

    expect(boxes().map((b) => [b.id, b.checked, b.disabled])).toEqual([
      ['leaf-2', false, false],
      ['leaf-3', true, false],
      ['leaf-5', false, false],
    ]);
    expect(button('儲存')!.disabled).toBeFalse();
  });

  it('cannot save or toggle while the grants are still loading', async () => {
    const reply = new Subject<MenuAuthorization>();
    grants.get.and.returnValue(reply);
    component.selectRole('User');
    await settle();

    expect(boxes().length).toBe(0);
    expect(button('儲存')!.disabled).toBeTrue();
    component.toggle(2, true);
    component.save();
    expect(grants.save).not.toHaveBeenCalled();

    reply.next({ roleId: 'User', menuItemIds: [3] });
    await settle();
    expect(boxes().length).toBe(3);
    component.save();
    expect(grants.save).toHaveBeenCalledOnceWith('User', [3]);
  });

  it('after a failed load shows an inline error instead of a checklist, and cannot save', async () => {
    grants.get.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.selectRole('User');
    await settle();

    expect(el().querySelector('[role=alert]')?.textContent).toContain('無法取得此角色的授權');
    expect(boxes().length).toBe(0);
    expect(button('儲存')!.disabled).toBeTrue();
    component.save();
    expect(grants.save).not.toHaveBeenCalled();
  });

  it('retry loads the same role again and restores the checklist', async () => {
    grants.get.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500 })));
    component.selectRole('User');
    await settle();
    grants.get.and.returnValue(of({ roleId: 'User', menuItemIds: [3] }));

    button('重試')!.click();
    await settle();

    expect(grants.get.calls.allArgs()).toEqual([['User'], ['User']]);
    expect(el().querySelector('[role=alert]')).toBeNull();
    expect(boxes().filter((b) => b.checked).map((b) => b.id)).toEqual(['leaf-3']);
    expect(button('儲存')!.disabled).toBeFalse();
  });

  it('switching role ignores the late reply for the previous role', () => {
    const admin = new Subject<MenuAuthorization>();
    const user = new Subject<MenuAuthorization>();
    grants.get.and.callFake((roleId) => (roleId === 'Admin' ? admin : user));

    component.selectRole('Admin');
    component.selectRole('User');
    admin.next({ roleId: 'Admin', menuItemIds: [2, 3, 5] });
    component.save();
    expect(grants.save).not.toHaveBeenCalled();

    user.next({ roleId: 'User', menuItemIds: [3] });
    component.save();
    expect(grants.save).toHaveBeenCalledOnceWith('User', [3]);
  });

  it('locks the role, the checkboxes and save until a running save finishes', async () => {
    const reply = new Subject<void>();
    grants.save.and.returnValue(reply);
    component.selectRole('User');
    await settle();
    expect(roleSelectDisabled()).toBeFalse();

    button('儲存')!.click();
    await settle();

    expect(roleSelectDisabled()).toBeTrue();
    expect(boxes().every((b) => b.disabled)).toBeTrue();
    expect(button('儲存')!.disabled).toBeTrue();
    component.selectRole('Admin');
    component.toggle(2, true);
    component.save();
    expect(component.roleId()).toBe('User');
    expect(component.isChecked(2)).toBeFalse();
    expect(grants.save).toHaveBeenCalledOnceWith('User', [3]);

    reply.next();
    await settle();
    expect(roleSelectDisabled()).toBeFalse();
    component.selectRole('Admin');
    expect(component.roleId()).toBe('Admin');
  });

  it('selecting a role loads its grants and checks them', () => {
    component.selectRole('User');

    expect(grants.get).toHaveBeenCalledWith('User');
    expect(component.isChecked(3)).toBeTrue();
    expect(component.isChecked(2)).toBeFalse();
  });

  it('toggling a leaf and saving sends the full checked set for that role', () => {
    component.selectRole('User');
    component.toggle(2, true);
    component.toggle(3, false);

    component.save();

    expect(grants.save).toHaveBeenCalledWith('User', [2]);
  });

  it('shows the server message and keeps the page usable when saving conflicts', () => {
    const add = spyOn(TestBed.inject(MessageService), 'add');
    component.selectRole('User');
    grants.save.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { message: '同時被修改' } })));

    component.save();

    expect(add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: '同時被修改' }));
    expect(component.saving()).toBeFalse();
  });

  it('keeps the page usable when saving is refused', () => {
    component.selectRole('User');
    grants.save.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: '群組不能授權' } })));

    component.save();

    expect(component.saving()).toBeFalse();
  });
});
