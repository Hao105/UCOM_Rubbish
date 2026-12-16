import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { AppUserList, FILTERS_KEY } from './app-user-list';
import { AppUserService } from '../../../core/services/app-user.service';

describe('AppUserList', () => {
  let fixture: ComponentFixture<AppUserList>;
  let component: AppUserList;
  let service: jasmine.SpyObj<AppUserService>;

  beforeEach(async () => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<AppUserService>('AppUserService', ['query', 'delete']);
    service.query.and.returnValue(of([
      { pkid: 1, userId: 'alice', userName: 'Alice', isActive: true, passwordUpdatedTime: null },
      { pkid: 2, userId: 'dave', userName: 'Dave', isActive: false, passwordUpdatedTime: '2026-01-02T10:00:00' },
    ]));
    await TestBed.configureTestingModule({
      imports: [AppUserList],
      providers: [provideRouter([]), provideNoopAnimations(), MessageService, { provide: AppUserService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(AppUserList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('renders one row per user and no password column', () => {
    const rows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(rows.length).toBe(2);
    expect((fixture.nativeElement as HTMLElement).textContent?.toLowerCase()).not.toContain('password hash');
  });

  it('search() sends an unchecked isActive as null', () => {
    component.filters = { keyword: ' al ', isActive: false };
    component.search();
    expect(service.query.calls.mostRecent().args[0]).toEqual({ keyword: 'al', isActive: null });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).isActive).toBeNull();
  });
});
