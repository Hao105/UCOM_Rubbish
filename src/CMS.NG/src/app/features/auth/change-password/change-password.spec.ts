import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { environment } from '@env/environment';
import { AuthService } from '../../../core/auth/auth.service';
import { signInPendingPasswordChange } from '../../../core/auth/auth.test-helpers';
import { ChangePassword } from './change-password';

describe('ChangePassword', () => {
  let fixture: ComponentFixture<ChangePassword>;
  let component: ChangePassword;
  let backend: HttpTestingController;
  let router: Router;
  const url = `${environment.apiUrl}/Auth/change-password`;

  beforeEach(async () => {
    sessionStorage.clear();
    signInPendingPasswordChange();
    await TestBed.configureTestingModule({
      imports: [ChangePassword],
      providers: [provideRouter([]), provideNoopAnimations(), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(ChangePassword);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  it('rejects a new password equal to the current one without calling the API', () => {
    component.currentPassword = 'Carol#Test1';
    component.newPassword = 'Carol#Test1';
    component.confirmNewPassword = 'Carol#Test1';

    component.submit();

    expect(component.error()).toContain('不可與目前密碼相同');
    backend.expectNone(url);
  });

  it('rejects a new password that breaks the policy', () => {
    component.currentPassword = 'Carol#Test1';
    component.newPassword = 'short';
    component.confirmNewPassword = 'short';

    component.submit();

    expect(component.error()).toContain('至少需 8 碼');
    backend.expectNone(url);
  });

  it('posts a valid change, stores the normal token and goes to the start page', () => {
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    component.currentPassword = 'Carol#Test1';
    component.newPassword = 'Carol#New1';
    component.confirmNewPassword = 'Carol#New1';

    component.submit();

    const req = backend.expectOne(url);
    expect(req.request.method).toBe('POST');
    req.flush({ userId: 'carol', userName: 'Carol', mustChangePassword: false, accessToken: 'normal.token.x' });

    expect(TestBed.inject(AuthService).profile()?.accessToken).toBe('normal.token.x');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('shows the API message when the server rejects the new password', () => {
    component.currentPassword = 'Carol#Test1';
    component.newPassword = 'Carol#New1';
    component.confirmNewPassword = 'Carol#New1';

    component.submit();

    backend
      .expectOne(url)
      .flush({ message: 'new password must not be the default password' }, { status: 400, statusText: 'Bad Request' });

    expect(component.error()).toBe('new password must not be the default password');
  });
});
