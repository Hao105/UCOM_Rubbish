import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AppUserForm } from './app-user-form';
import { AuthService } from '../../../core/auth/auth.service';
import { signIn } from '../../../core/auth/auth.test-helpers';
import { AppUserService } from '../../../core/services/app-user.service';

describe('AppUserForm', () => {
  let service: jasmine.SpyObj<AppUserService>;

  beforeEach(() => {
    service = jasmine.createSpyObj<AppUserService>('AppUserService', ['create', 'update', 'get']);
    service.create.and.returnValue(of({ userId: 'erin' }));
    service.get.and.returnValue(of({ pkid: 1, userId: 'alice', userName: 'Alice', isActive: true, passwordUpdatedTime: null }));
  });

  afterEach(() => sessionStorage.clear());

  async function create(roles: string[] | null, id?: string): Promise<{ fixture: ComponentFixture<AppUserForm>; component: AppUserForm }> {
    if (roles) signIn(roles);
    TestBed.configureTestingModule({
      imports: [AppUserForm],
      providers: [
        provideRowAuditStub(),
        provideRouter([{ path: "**", children: [] }]), provideNoopAnimations(), provideHttpClient(), provideHttpClientTesting(), MessageService,
        { provide: AppUserService, useValue: service },
      ],
    });
    await TestBed.compileComponents();
    const fixture = TestBed.createComponent(AppUserForm);
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return { fixture, component: fixture.componentInstance };
  }

  it('has no password control at all', async () => {
    const { component } = await create(['User']);
    expect(component.form.contains('password')).toBeFalse();
    expect(component.form.contains('passwordHash')).toBeFalse();
    expect(Object.keys(component.form.controls)).toEqual(['userId', 'userName', 'isActive']);
  });

  it('creates with only userId, userName and isActive', async () => {
    const { component } = await create(['User']);
    component.form.patchValue({ userId: ' erin ', userName: 'Erin' });
    component.save();
    expect(service.create).toHaveBeenCalledWith({ userId: 'erin', userName: 'Erin', isActive: true });
  });

  it('shows the reset button on edit for an Admin', async () => {
    const { fixture } = await create(['Admin'], 'alice');
    expect(fixture.nativeElement.querySelector('[data-testid="reset-password"]')).not.toBeNull();
  });

  it('hides the reset button for a non-Admin', async () => {
    const { fixture } = await create(['User'], 'alice');
    expect(fixture.nativeElement.querySelector('[data-testid="reset-password"]')).toBeNull();
  });

  it('hides the reset button on create, even for an Admin', async () => {
    const { fixture } = await create(['Admin']);
    expect(fixture.nativeElement.querySelector('[data-testid="reset-password"]')).toBeNull();
  });

  it('performReset sends only the UserId', async () => {
    const { component } = await create(['Admin'], 'alice');
    const auth = TestBed.inject(AuthService);
    const spy = spyOn(auth, 'resetPassword').and.returnValue(of(undefined));
    component.performReset('alice');
    expect(spy).toHaveBeenCalledOnceWith('alice');
  });
});
