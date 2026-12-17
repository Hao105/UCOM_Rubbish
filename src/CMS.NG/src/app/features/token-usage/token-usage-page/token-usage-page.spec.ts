import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { FILTERS_KEY, TokenUsagePage } from './token-usage-page';
import { TokenUsageService } from '../../../core/services/token-usage.service';
import { TokenUsageDailyRow } from '../../../core/models/token-usage.model';
import { UserLookup } from '../../../core/models/app-role.model';
import { LookupService } from '../../../core/services/lookup.service';

// Taipei (UTC+8) 2026-12-17 01:30. The Taipei "today" must be 2026-12-17 regardless of the browser zone.
const TAIPEI_NOW = new Date('2026-12-16T17:30:00Z');
const USERS: UserLookup[] = [
  { userId: 'alice', userName: 'Alice Chen' },
  { userId: 'bob', userName: 'Bob Lin' },
];

describe('TokenUsagePage', () => {
  let fixture: ComponentFixture<TokenUsagePage>;
  let component: TokenUsagePage;
  let service: jasmine.SpyObj<TokenUsageService>;
  let lookup: jasmine.SpyObj<LookupService>;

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
    lookup = jasmine.createSpyObj<LookupService>('LookupService', ['appUsers']);
    lookup.appUsers.and.returnValue(of(USERS));
    service.query.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [TokenUsagePage],
      providers: [
        provideNoopAnimations(),
        { provide: TokenUsageService, useValue: service },
        { provide: LookupService, useValue: lookup },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    jasmine.clock().uninstall();
    sessionStorage.clear();
  });

  describe('filter form', () => {
    it('defaults the range to the last 7 Taipei days (today inclusive)', () => {
      create();
      expect(component.form.to).toEqual(new Date(2026, 11, 17));
      expect(component.form.from).toEqual(new Date(2026, 11, 11));
    });

    it('starts with no user selected (null, not an empty string)', () => {
      create();
      expect(component.form.userId).toBeNull();
    });

    it('loads the default 7-day range on open', () => {
      create();
      expect(service.query).toHaveBeenCalledTimes(1);
      expect(service.query).toHaveBeenCalledWith({
        userId: null,
        usageDateFrom: '2026-12-11',
        usageDateTo: '2026-12-17',
        project: null,
        model: null,
      });
    });

    it('loads on open with the restored filters when they were saved', () => {
      sessionStorage.setItem(FILTERS_KEY, JSON.stringify({
        userId: 'alice', usageDateFrom: '2026-12-05', usageDateTo: '2026-12-09', project: 'portal', model: null,
      }));
      create();
      expect(service.query).toHaveBeenCalledWith({
        userId: 'alice', usageDateFrom: '2026-12-05', usageDateTo: '2026-12-09', project: 'portal', model: null,
      });
    });

    it('blocks submit and shows an error when start is after end', () => {
      create();
      const callsOnOpen = service.query.calls.count();
      component.form.from = new Date(2026, 11, 17);
      component.form.to = new Date(2026, 11, 10);
      component.search();
      fixture.detectChanges();
      expect(service.query.calls.count()).toBe(callsOnOpen);
      expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('日期起不可晚於日期迄');
    });

    it('allows a 31-day range (inclusive) and blocks 32 days with an error', () => {
      create();
      component.form.from = new Date(2026, 10, 2);
      component.form.to = new Date(2026, 11, 2);
      component.search();
      expect(service.query).toHaveBeenCalledTimes(2); // 1 on open + 1 search

      component.form.from = new Date(2026, 10, 1);
      component.search();
      fixture.detectChanges();
      expect(service.query).toHaveBeenCalledTimes(2);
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

    it('clear resets the form to defaults and re-queries with the defaults', () => {
      create();
      component.form.userId = 'alice';
      component.form.project = 'portal';
      component.form.model = 'claude-opus';
      component.form.from = new Date(2026, 0, 1);
      component.search();
      service.query.calls.reset();

      component.reset();

      expect(component.form.userId).toBeNull();
      expect(component.form.project).toBe('');
      expect(component.form.model).toBe('');
      expect(component.form.to).toEqual(new Date(2026, 11, 17));
      expect(component.form.from).toEqual(new Date(2026, 11, 11));
      expect(service.query).toHaveBeenCalledTimes(1);
      expect(service.query).toHaveBeenCalledWith({
        userId: null,
        usageDateFrom: '2026-12-11',
        usageDateTo: '2026-12-17',
        project: null,
        model: null,
      });
      expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!)).toEqual({
        userId: null,
        usageDateFrom: '2026-12-11',
        usageDateTo: '2026-12-17',
        project: null,
        model: null,
      });
    });

    it('loads the user dropdown options from the existing user lookup', () => {
      create();
      expect(lookup.appUsers).toHaveBeenCalled();
      expect(component.users()).toEqual(USERS);
    });

    it('shows the selected user name and sends the user code as userId', async () => {
      create();
      component.form.userId = 'bob';
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('.p-select-label')?.textContent).toContain('Bob Lin');

      component.search();
      expect(service.query.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ userId: 'bob' }));
    });

    it('sends null, not false or an empty string, when the user selection is cleared', () => {
      create();
      component.form.userId = 'alice';
      component.search();
      component.form.userId = null;
      component.search();
      expect(service.query.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ userId: null }));
    });
  });

  describe('daily table', () => {
    const ROW_ALICE: TokenUsageDailyRow = {
      userId: 'alice', usageDate: '2026-12-16', project: 'portal', model: 'claude-opus',
      tokensIn: 1234, cacheWrite5mTokens: 0, cacheWrite1hTokens: 5, cacheReadTokens: 1000000, tokensOut: 99, costUsd: 0.5,
    };
    const ROW_BOB: TokenUsageDailyRow = {
      userId: 'bob', usageDate: '2026-12-17', project: 'api', model: 'claude-sonnet',
      tokensIn: 10, cacheWrite5mTokens: 1, cacheWrite1hTokens: 2, cacheReadTokens: 3, tokensOut: 4, costUsd: 0.1234,
    };

    beforeEach(() => {
      service.query.and.returnValue(of([ROW_ALICE, ROW_BOB]));
      create();
    });

    function cellsOf(row: number): string[] {
      const tr = fixture.nativeElement.querySelectorAll('tbody tr')[row] as HTMLElement;
      return Array.from(tr.querySelectorAll('td')).map((td) => (td as HTMLElement).textContent!.trim());
    }

    function footerCells(): string[] {
      const tfoot = fixture.nativeElement.querySelector('tfoot') as HTMLElement | null;
      if (!tfoot) return [];
      return Array.from(tfoot.querySelectorAll('td')).map((td) => (td as HTMLElement).textContent!.trim());
    }

    function text(): string {
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    }

    function search(): void {
      component.search();
      fixture.detectChanges();
    }

    it('shows the ten columns in order, with a cache note beside the input column', () => {
      search();
      const headers = Array.from(fixture.nativeElement.querySelectorAll('thead th') as NodeListOf<HTMLElement>)
        .map((th) => th.textContent!.replace(/\s+/g, ' ').trim());
      expect(headers.length).toBe(10);
      expect(headers[0]).toBe('日期');
      expect(headers[1]).toBe('使用者');
      expect(headers[2]).toBe('專案');
      expect(headers[3]).toBe('模型');
      expect(headers[4]).toContain('輸入（含快取）');
      expect(headers[5]).toBe('5 分鐘快取寫入');
      expect(headers[6]).toBe('1 小時快取寫入');
      expect(headers[7]).toBe('快取讀取');
      expect(headers[8]).toBe('輸出');
      expect(headers[9]).toBe('費用（美元）');
      expect(headers[4]).toContain('已包含快取寫入與快取讀取');
    });

    it('formats tokens with thousands separators and no decimals, cost with 4 decimals, date as given', () => {
      search();
      expect(cellsOf(0)).toEqual([
        '2026-12-16', 'Alice Chen', 'portal', 'claude-opus',
        '1,234', '0', '5', '1,000,000', '99', '0.5000',
      ]);
    });

    it('shows the user name for the user code, and the code itself when the name is unknown', () => {
      service.query.and.returnValue(of([ROW_ALICE, { ...ROW_BOB, userId: 'zed' }]));
      search();
      expect(cellsOf(0)[1]).toBe('Alice Chen');
      expect(cellsOf(1)[1]).toBe('zed');
    });

    it('footer sums the displayed rows', () => {
      search();
      expect(footerCells()).toEqual(['合計', '1,244', '1', '7', '1,000,003', '103', '0.6234']);
    });

    it('footer follows the rows currently displayed after a new query', () => {
      search();
      service.query.and.returnValue(of([ROW_BOB]));
      component.search();
      fixture.detectChanges();
      expect(footerCells()).toEqual(['合計', '10', '1', '2', '3', '4', '0.1234']);
    });

    it('sends the model filter to the backend', () => {
      component.form.model = 'claude-opus';
      search();
      expect(service.query).toHaveBeenCalledWith(jasmine.objectContaining({ model: 'claude-opus' }));
    });

    it('shows a loading state with no table while the query is in flight', () => {
      service.query.and.returnValue(new Subject<TokenUsageDailyRow[]>().asObservable());
      search();
      expect(fixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('載入中');
      expect(fixture.nativeElement.querySelector('table')).toBeNull();
      expect(text()).not.toContain('沒有資料');
    });

    it('shows an empty state with no table or footer when the query returns no rows', () => {
      service.query.and.returnValue(of([]));
      search();
      expect(text()).toContain('沒有資料');
      expect(fixture.nativeElement.querySelector('table')).toBeNull();
      expect(footerCells()).toEqual([]);
    });

    it('shows a load failure message with no table when the query fails, then recovers', () => {
      service.query.and.returnValue(throwError(() => new Error('boom')));
      search();
      expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('無法取得用量資料');
      expect(fixture.nativeElement.querySelector('table')).toBeNull();
      expect(text()).not.toContain('沒有資料');

      service.query.and.returnValue(of([ROW_ALICE]));
      search();
      expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
      expect(fixture.nativeElement.querySelector('table')).not.toBeNull();
    });
  });
});
