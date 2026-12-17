import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { FILTERS_KEY, TokenUsagePage } from './token-usage-page';
import { TokenUsageService } from '../../../core/services/token-usage.service';

// Taipei (UTC+8) 2026-12-17 01:30. The Taipei "today" must be 2026-12-17 regardless of the browser zone.
const TAIPEI_NOW = new Date('2026-12-16T17:30:00Z');

describe('TokenUsagePage filter form', () => {
  let fixture: ComponentFixture<TokenUsagePage>;
  let component: TokenUsagePage;
  let service: jasmine.SpyObj<TokenUsageService>;

  function create(): void {
    fixture = TestBed.createComponent(TokenUsagePage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(async () => {
    sessionStorage.clear();
    jasmine.clock().install();
    jasmine.clock().mockDate(TAIPEI_NOW);
    service = jasmine.createSpyObj<TokenUsageService>('TokenUsageService', ['query']);
    service.query.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [TokenUsagePage],
      providers: [provideNoopAnimations(), { provide: TokenUsageService, useValue: service }],
    }).compileComponents();
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    sessionStorage.clear();
  });

  it('defaults the range to the last 7 Taipei days (today inclusive)', () => {
    create();
    expect(component.form.to).toEqual(new Date(2026, 11, 17));
    expect(component.form.from).toEqual(new Date(2026, 11, 11));
  });

  it('blocks submit and shows an error when start is after end', () => {
    create();
    component.form.from = new Date(2026, 11, 17);
    component.form.to = new Date(2026, 11, 10);
    component.search();
    fixture.detectChanges();
    expect(service.query).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('日期起不可晚於日期迄');
  });

  it('allows a 31-day range (inclusive) and blocks 32 days with an error', () => {
    create();
    component.form.from = new Date(2026, 10, 2);
    component.form.to = new Date(2026, 11, 2);
    component.search();
    expect(service.query).toHaveBeenCalledTimes(1);

    component.form.from = new Date(2026, 10, 1);
    component.search();
    fixture.detectChanges();
    expect(service.query).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('31 天');
  });

  it('sends the date parts of the local calendar date, not a UTC-shifted one', () => {
    create();
    component.form.from = new Date(2026, 11, 1);
    component.form.to = new Date(2026, 11, 3);
    component.form.userId = ' ';
    component.form.project = 'api';
    component.form.model = '';
    component.search();
    expect(service.query).toHaveBeenCalledWith({
      userId: null,
      usageDateFrom: '2026-12-01',
      usageDateTo: '2026-12-03',
      project: 'api',
      model: null,
    });
  });

  it('saves filters to sessionStorage and restores them on re-entry', () => {
    create();
    component.form.userId = 'alice';
    component.form.project = 'portal';
    component.form.model = 'claude-opus';
    component.form.from = new Date(2026, 11, 5);
    component.form.to = new Date(2026, 11, 9);
    component.search();

    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual({
      userId: 'alice',
      usageDateFrom: '2026-12-05',
      usageDateTo: '2026-12-09',
      project: 'portal',
      model: 'claude-opus',
    });

    fixture.destroy();
    create();
    expect(component.form.userId).toBe('alice');
    expect(component.form.project).toBe('portal');
    expect(component.form.model).toBe('claude-opus');
    expect(component.form.from).toEqual(new Date(2026, 11, 5));
    expect(component.form.to).toEqual(new Date(2026, 11, 9));
  });

  it('clear resets the form to defaults and removes the saved filters', () => {
    create();
    component.form.userId = 'alice';
    component.form.from = new Date(2026, 0, 1);
    component.search();

    component.reset();

    expect(component.form.userId).toBe('');
    expect(component.form.project).toBe('');
    expect(component.form.model).toBe('');
    expect(component.form.to).toEqual(new Date(2026, 11, 17));
    expect(component.form.from).toEqual(new Date(2026, 11, 11));
    expect(sessionStorage.getItem(FILTERS_KEY)).toBeNull();
  });
});
