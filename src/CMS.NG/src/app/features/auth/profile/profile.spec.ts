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

  function component(): Profile {
    return fixture.componentInstance;
  }
});
