import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MessageService } from 'primeng/api';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { App } from './app';
import { signIn } from './core/auth/auth.test-helpers';
import { AUTH_STORAGE_KEY, AuthService } from './core/auth/auth.service';
import { MenuNode } from './core/models/menu.model';
import { environment } from '@env/environment';

/** Menu the API returns for an Admin: 系統管理 with one leaf. */
const adminMenu: MenuNode[] = [
  {
    pkid: 1,
    labelEn: 'Admin',
    labelZh: '系統管理',
    route: null,
    icon: 'pi pi-shield',
    children: [{ pkid: 2, labelEn: 'AppRole', labelZh: '角色', route: '/app-roles', icon: 'pi pi-id-card', children: [] }],
  },
];

/** Menu the API returns for an Admin once the 用量 leaf is granted: 系統管理 with 角色 and 用量. */
const adminUsageMenu: MenuNode[] = [
  {
    pkid: 1,
    labelEn: 'Admin',
    labelZh: '系統管理',
    route: null,
    icon: 'pi pi-shield',
    children: [
      { pkid: 2, labelEn: 'AppRole', labelZh: '角色', route: '/app-roles', icon: 'pi pi-id-card', children: [] },
      { pkid: 3, labelEn: 'TokenUsage', labelZh: '用量', route: '/token-usage', icon: 'pi pi-chart-bar', children: [] },
    ],
  },
];

/** Menu the API returns for a non-Admin user: the Course and Home groups. */
const userMenu: MenuNode[] = [
  {
    pkid: 4,
    labelEn: 'Course',
    labelZh: '課程管理',
    route: null,
    icon: 'pi pi-book',
    children: [
      { pkid: 5, labelEn: 'Partner', labelZh: '原廠', route: '/partners', icon: 'pi pi-building', children: [] },
      { pkid: 6, labelEn: 'Course', labelZh: '課程', route: '/courses', icon: 'pi pi-graduation-cap', children: [] },
    ],
  },
  {
    pkid: 7,
    labelEn: 'Home',
    labelZh: '首頁',
    route: null,
    icon: 'pi pi-home',
    children: [
      { pkid: 8, labelEn: 'FeaturedPromoItem', labelZh: '上稿作業', route: '/featured-promo-items', icon: 'pi pi-megaphone', children: [] },
    ],
  },
];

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

  /** Signs in with the given roles, renders the shell, and answers the GET /menu/me the shell sends. */
  function create(roles: string[], menu: MenuNode[]) {
    signIn(roles, { userName: 'Alice' });
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const backend = TestBed.inject(HttpTestingController);
    backend.expectOne(`${environment.apiUrl}/menu/me`).flush(menu);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('should create the app', () => {
    signIn(['User']);
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the 系統管理 Admin > 角色 AppRole sidebar entry from the menu API', () => {
    const el = create(['Admin'], adminMenu);
    expect(adminGroup(el)).toBeTruthy();
    const link = el.querySelector('a.nav-item') as HTMLAnchorElement;
    expect(link.textContent).toContain('角色 AppRole');
    expect(link.getAttribute('href')).toBe('/app-roles');
  });

  it('shows the 系統管理 > 用量 TokenUsage entry to an Admin', () => {
    const el = create(['Admin'], adminUsageMenu);
    const links = Array.from(el.querySelectorAll('a.nav-item')).map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(links).toContain(['用量 TokenUsage', '/token-usage']);
  });

  it('hides the 用量 TokenUsage entry from a non-Admin user', () => {
    const el = create(['User'], userMenu);
    const hrefs = Array.from(el.querySelectorAll('a.nav-item')).map((a) => a.getAttribute('href'));
    expect(hrefs).not.toContain('/token-usage');
  });

  it('shows only the groups and items the menu API returns for the user', () => {
    const el = create(['User'], userMenu);
    const groups = Array.from(el.querySelectorAll('.nav-group')).map((g) => g.textContent?.trim());
    const links = Array.from(el.querySelectorAll('a.nav-item')).map((a) => [a.textContent?.trim(), a.getAttribute('href')]);
    expect(groups).toEqual(['課程管理 Course', '首頁 Home']);
    expect(links).toEqual([
      ['原廠 Partner', '/partners'],
      ['課程 Course', '/courses'],
      ['上稿作業 FeaturedPromoItem', '/featured-promo-items'],
    ]);
  });

  it('renders no sidebar items when the menu API returns an empty tree', () => {
    const el = create(['User'], []);
    expect(el.querySelector('.sidebar')).toBeTruthy();
    expect(el.querySelectorAll('a.nav-item').length).toBe(0);
  });

  it('shows an empty-state notice instead of a blank sidebar when the user has no visible items', () => {
    const el = create(['User'], []);
    expect(el.querySelector('.empty-menu')?.textContent).toContain('目前沒有可用的選單');
  });

  it('shows an error notice when the menu API fails, and the shell still renders', () => {
    signIn(['User']);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne(`${environment.apiUrl}/menu/me`)
      .flush('boom', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.empty-menu')?.textContent).toContain('無法載入選單');
    expect(el.querySelector('.sidebar')).toBeTruthy();
  });

  it('shows no empty-state notice while the menu is still loading', () => {
    signIn(['User']);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.empty-menu')).toBeNull();
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/menu/me`).flush([]);
  });

  it('labels groups and items as 中文 English', () => {
    const el = create(['Admin'], adminMenu);
    expect(adminGroup(el)?.textContent).toContain('系統管理 Admin');
    const link = el.querySelector('a.nav-item') as HTMLAnchorElement;
    expect(link.textContent).toContain('角色 AppRole');
  });

  it('shows the signed-in UserName in the app shell', () => {
    const el = create(['User'], userMenu);
    expect(el.querySelector('.topbar')?.textContent).toContain('Alice');
  });

  it('logout clears session storage and shows the Login page instead of the shell', () => {
    signIn(['User']);
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(`${environment.apiUrl}/menu/me`).flush(userMenu);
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
    backend.expectOne(`${environment.apiUrl}/menu/me`).flush(userMenu);

    auth.updateProfile('Alice Smith').subscribe();
    backend.expectOne(`${environment.apiUrl}/Auth/profile`).flush({ userId: 'alice', userName: 'Alice Smith' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('.topbar')?.textContent).toContain('Alice Smith');
    backend.verify();
  });
});
