import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { MessageService } from 'primeng/api';
import { MenuAuthorizationPage } from './menu-authorization';
import { AppRoleService } from '../../../core/services/app-role.service';
import { MenuItemService } from '../../../core/services/menu-item.service';
import { MenuAuthorizationService } from '../../../core/services/menu-authorization.service';
import { AppRole } from '../../../core/models/app-role.model';
import { MenuItem } from '../../../core/models/menu-item.model';

describe('MenuAuthorizationPage', () => {
  let fixture: ComponentFixture<MenuAuthorizationPage>;
  let component: MenuAuthorizationPage;
  let roles: jasmine.SpyObj<AppRoleService>;
  let items: jasmine.SpyObj<MenuItemService>;
  let auth: jasmine.SpyObj<MenuAuthorizationService>;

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
  ];

  beforeEach(async () => {
    roles = jasmine.createSpyObj<AppRoleService>('AppRoleService', ['getAll']);
    roles.getAll.and.returnValue(of(roleRows));
    items = jasmine.createSpyObj<MenuItemService>('MenuItemService', ['getAll']);
    items.getAll.and.returnValue(of(menuRows));
    auth = jasmine.createSpyObj<MenuAuthorizationService>('MenuAuthorizationService', ['get', 'save']);
    auth.get.and.returnValue(of({ roleId: 'User', menuItemIds: [3] }));
    auth.save.and.returnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [MenuAuthorizationPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: AppRoleService, useValue: roles },
        { provide: MenuItemService, useValue: items },
        { provide: MenuAuthorizationService, useValue: auth },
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

  it('selecting a role loads its grants and checks them', () => {
    component.selectRole('User');

    expect(auth.get).toHaveBeenCalledWith('User');
    expect(component.isChecked(3)).toBeTrue();
    expect(component.isChecked(2)).toBeFalse();
  });

  it('toggling a leaf and saving sends the full checked set for that role', () => {
    component.selectRole('User');
    component.toggle(2, true);
    component.toggle(3, false);

    component.save();

    expect(auth.save).toHaveBeenCalledWith('User', [2]);
  });

  it('keeps the page usable when saving is refused', () => {
    component.selectRole('User');
    auth.save.and.returnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: '群組不能授權' } })));

    component.save();

    expect(component.saving()).toBeFalse();
  });
});
