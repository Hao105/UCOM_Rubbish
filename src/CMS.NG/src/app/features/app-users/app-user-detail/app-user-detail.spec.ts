import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AppUserDetail } from './app-user-detail';
import { AppUserService } from '../../../core/services/app-user.service';
import { AppUser } from '../../../core/models/app-user.model';

describe('AppUserDetail', () => {
  let service: jasmine.SpyObj<AppUserService>;

  const user: AppUser = {
    pkid: 1,
    userId: 'helen',
    userName: 'Helen Chen',
    isActive: true,
    passwordUpdatedTime: null,
    roleCount: 1,
    roles: [{ pkid: 7, roleId: 'Admin', roleName: 'Administrator' }],
  };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [AppUserDetail],
      providers: [provideRouter([]), { provide: AppUserService, useValue: service }],
    }).compileComponents();
    const fixture = TestBed.createComponent(AppUserDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<AppUserService>('AppUserService', ['get']);
  });

  it('loads the user by pkid from the route and shows its fields', async () => {
    service.get.and.returnValue(of(user));
    const el = await create('1');

    expect(service.get).toHaveBeenCalledWith(1);
    expect(el.querySelector('[data-field="userId"]')?.textContent).toContain('helen');
    expect(el.querySelector('[data-field="userName"]')?.textContent).toContain('Helen Chen');
    expect(el.querySelector('[data-field="isActive"]')?.textContent).toContain('是');
    expect(el.querySelector('[data-field="passwordUpdatedTime"]')?.textContent).toContain('—');
  });

  it('links each assigned role to its detail page', async () => {
    service.get.and.returnValue(of(user));
    const el = await create('1');

    const link = el.querySelector('.chips a');
    expect(link?.textContent).toContain('Administrator (Admin)');
    expect(link?.getAttribute('href')).toBe('/app-roles/7');
  });

  it('shows a not-found message when the API fails', async () => {
    service.get.and.returnValue(throwError(() => ({ status: 404 })));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99 的使用者');
  });
});
