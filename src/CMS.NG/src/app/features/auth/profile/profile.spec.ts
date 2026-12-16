import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';
import { environment } from '@env/environment';
import { Profile } from './profile';
import { AuthService } from '../../../core/auth/auth.service';
import { signIn } from '../../../core/auth/auth.test-helpers';

describe('Profile', () => {
  let fixture: ComponentFixture<Profile>;
  let backend: HttpTestingController;
  let auth: AuthService;
  const url = `${environment.apiUrl}/Auth/profile`;

  beforeEach(async () => {
    sessionStorage.clear();
    signIn(['Admin', 'User'], { userName: 'Alice' });
    await TestBed.configureTestingModule({
      imports: [Profile],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    fixture = TestBed.createComponent(Profile);
    fixture.detectChanges();
  });

  afterEach(() => {
    backend.verify();
    sessionStorage.clear();
  });

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  it('shows UserId and roles read-only, and UserName editable', () => {
    const userId = el().querySelector<HTMLInputElement>('input[name="userId"]')!;
    const userName = el().querySelector<HTMLInputElement>('input[name="userName"]')!;

    expect(userId.value).toBe('alice');
    expect(userId.hasAttribute('readonly')).toBeTrue();
    expect(userName.value).toBe('Alice');
    expect(userName.hasAttribute('readonly')).toBeFalse();

    const chips = [...el().querySelectorAll('.role-chip')].map((c) => c.textContent?.trim());
    expect(chips).toEqual(['Admin', 'User']);
    expect(el().querySelectorAll('.roles input').length).toBe(0);
  });

  it('saving sends only the UserName and updates the signed-in profile (shell and session storage)', () => {
    component().userName = '  Alice Smith  ';
    component().save();

    const req = backend.expectOne(url);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ userName: 'Alice Smith' });
    req.flush({ userId: 'alice', userName: 'Alice Smith' });

    expect(auth.profile()?.userName).toBe('Alice Smith');
    expect(JSON.parse(sessionStorage.getItem('cms.auth.profile')!).userName).toBe('Alice Smith');
  });

  it('does not call the API when UserName is blank', () => {
    component().userName = '   ';
    component().save();

    expect(component().error()).toBe('UserName 為必填');
    backend.expectNone(url);
  });

  describe('change password', () => {
    const passwordUrl = `${environment.apiUrl}/Auth/change-password`;

    function fill(current: string, next: string, confirm: string): void {
      component().currentPassword = current;
      component().newPassword = next;
      component().confirmNewPassword = confirm;
    }

    it('requires all three fields before calling the API', () => {
      fill('', 'Newpass#1', 'Newpass#1');
      component().changePassword();

      expect(component().passwordError()).toBe('請填寫目前密碼、新密碼與確認新密碼');
      backend.expectNone(passwordUrl);
    });

    it('rejects a new password under 8 characters with the bilingual policy message', () => {
      fill('old', 'Ab#1', 'Ab#1');
      component().changePassword();

      expect(component().passwordError()).toContain('密碼長度至少需 8 碼');
      expect(component().passwordError()).toContain('uppercase / lowercase / digit / symbol');
      backend.expectNone(passwordUrl);
    });

    it('rejects a new password with fewer than 3 of the 4 classes', () => {
      fill('old', 'abcdefgh', 'abcdefgh');
      component().changePassword();

      expect(component().passwordError()).toContain('密碼長度至少需 8 碼');
      backend.expectNone(passwordUrl);
    });

    it('rejects when new and confirm differ', () => {
      fill('old', 'Newpass#1', 'Newpass#2');
      component().changePassword();

      expect(component().passwordError()).toBe('新密碼與確認新密碼不相符');
      backend.expectNone(passwordUrl);
    });

    it('sends the three fields on a valid change and clears them on success', () => {
      fill('old-pass', 'Newpass#1', 'Newpass#1');
      component().changePassword();

      const req = backend.expectOne(passwordUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({
        currentPassword: 'old-pass',
        newPassword: 'Newpass#1',
        confirmNewPassword: 'Newpass#1',
      });
      req.flush(null, { status: 204, statusText: 'No Content' });

      expect(component().passwordError()).toBeNull();
      expect(component().currentPassword).toBe('');
      expect(component().newPassword).toBe('');
    });

    it('shows a message when the server rejects the change', () => {
      fill('wrong', 'Newpass#1', 'Newpass#1');
      component().changePassword();

      backend.expectOne(passwordUrl).flush({ message: 'current password is incorrect' }, { status: 400, statusText: 'Bad Request' });

      expect(component().passwordError()).toContain('目前密碼不正確');
    });
  });

  function component(): Profile {
    return fixture.componentInstance;
  }
});
