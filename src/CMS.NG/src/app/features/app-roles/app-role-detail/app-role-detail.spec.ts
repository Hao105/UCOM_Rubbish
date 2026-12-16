import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AppRoleDetail } from './app-role-detail';
import { AppRoleService } from '../../../core/services/app-role.service';
import { AppRole } from '../../../core/models/app-role.model';

describe('AppRoleDetail', () => {
  let fixture: ComponentFixture<AppRoleDetail>;
  let service: jasmine.SpyObj<AppRoleService>;

  const role: AppRole = {
    pkid: 1,
    roleId: 'Admin',
    roleName: 'Administrator',
    permissionLevel: 1,
    description: '系統管理員',
    userCount: 2,
    users: [
      { userId: 'helen', userName: 'Helen' },
      { userId: 'miles@uuu.com.tw', userName: 'Miles Sun' },
    ],
  };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [AppRoleDetail],
      providers: [
        provideRowAuditStub(),provideRouter([]), { provide: AppRoleService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(AppRoleDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AppRoleService>('AppRoleService', ['get']);
  });

  it('loads the role by pkid from the route and shows its fields', async () => {
    service.get.and.returnValue(of(role));
    const el = await create('1');

    expect(service.get).toHaveBeenCalledWith(1);
    expect(el.querySelector('[data-field="roleId"]')?.textContent).toContain('Admin');
    expect(el.querySelector('[data-field="roleName"]')?.textContent).toContain('Administrator');
    expect(el.querySelector('[data-field="permissionLevel"]')?.textContent).toContain('1');
    expect(el.querySelector('[data-field="description"]')?.textContent).toContain('系統管理員');
  });

  it('lists the assigned users', async () => {
    service.get.and.returnValue(of(role));
    const el = await create('1');

    expect(el.textContent).toContain('Helen (helen)');
    expect(el.textContent).toContain('Miles Sun (miles@uuu.com.tw)');
  });

  it('shows a not-found message when the API fails', async () => {
    service.get.and.returnValue(throwError(() => ({ status: 404 })));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99 的角色');
  });
});
