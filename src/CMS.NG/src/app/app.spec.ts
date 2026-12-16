import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { signIn } from './core/auth/auth.test-helpers';
import { AUTH_STORAGE_KEY, AuthService } from './core/auth/auth.service';
import { HttpTestingController } from '@angular/common/http/testing';
import { environment } from '@env/environment';

function adminGroup(el: HTMLElement): HTMLElement | undefined {
  return Array.from(el.querySelectorAll<HTMLElement>('.nav-group')).find((b) => b.textContent?.includes('系統管理 Admin'));
}

describe('App', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
  });

  afterEach(() => sessionStorage.clear());

  function create(roles: string[]) {
    signIn(roles, { userName: 'Alice' });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('should create the app', () => {
    signIn(['User']);
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the 系統管理 Admin > 角色 AppRole sidebar entry for Admin users', () => {
    const el = create(['Admin']);
    expect(adminGroup(el)).toBeTruthy();
    const link = el.querySelector('a.nav-item') as HTMLAnchorElement;
    expect(link.textContent).toContain('角色 AppRole');
    expect(link.getAttribute('href')).toBe('/app-roles');
  });

  it('hides the 系統管理 Admin group for users without the Admin role', () => {
    const el = create(['User', 'Editor']);
    expect(adminGroup(el)).toBeUndefined();
    expect(el.querySelector('a[href="/app-roles"]')).toBeNull();
  });

  it('shows the signed-in UserName in the app shell', () => {
    const el = create(['User']);
    expect(el.querySelector('.topbar')?.textContent).toContain('Alice');
  });

  it('logout clears session storage and shows the Login page instead of the shell', () => {
    signIn(['User']);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    fixture.componentInstance['logout']();
    fixture.detectChanges();

    expect(sessionStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
    expect((fixture.nativeElement as HTMLElement).querySelector('.sidebar')).toBeNull();
  });

  it('updates the shell header when the UserName is saved on My Profile', () => {
    signIn(['User'], { userName: 'Alice' });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const auth = TestBed.inject(AuthService);
    const backend = TestBed.inject(HttpTestingController);

    auth.updateProfile('Alice Smith').subscribe();
    backend.expectOne(`${environment.apiUrl}/Auth/profile`).flush({ userId: 'alice', userName: 'Alice Smith' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.topbar')?.textContent).toContain('Alice Smith');
    backend.verify();
  });
});
