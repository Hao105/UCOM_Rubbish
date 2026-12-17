import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TokenUsageService } from '../../../core/services/token-usage.service';
import { LookupService } from '../../../core/services/lookup.service';
import { TokenUsageDailyRow, TokenUsageQuery } from '../../../core/models/token-usage.model';
import { UserLookup } from '../../../core/models/app-role.model';
import { addDays, parseIso, taipeiToday, toIso } from '../../../core/utils/date.util';

export const FILTERS_KEY = 'token-usage-filters';
export const MAX_RANGE_DAYS = 31;

/** Column sums for the footer row. */
export interface DailyTotals {
  tokensIn: number;
  cacheWrite5mTokens: number;
  cacheWrite1hTokens: number;
  cacheReadTokens: number;
  tokensOut: number;
  costUsd: number;
}

/** Form state. Dates are local Dates; blank text inputs are ''. userId is null when the dropdown is cleared. */
export interface TokenUsageFilterForm {
  userId: string | null;
  from: Date | null;
  to: Date | null;
  project: string;
  model: string;
}

@Component({
  selector: 'app-token-usage-page',
  imports: [DecimalPipe, FormsModule, ButtonModule, DatePickerModule, InputTextModule, SelectModule, TableModule],
  templateUrl: './token-usage-page.html',
  styleUrl: './token-usage-page.scss',
})
export class TokenUsagePage implements OnInit {
  private readonly service = inject(TokenUsageService);
  private readonly lookups = inject(LookupService);

  /** Options for the user dropdown (userId = value, userName = label). */
  readonly users = signal<UserLookup[]>([]);

  /** Shows the user name for a user code; falls back to the code when no loaded option has that code. */
  displayUser(userId: string): string {
    return this.users().find((u) => u.userId === userId)?.userName || userId;
  }

  /** Loads the user options, then opens with the default (or restored) range already loaded. */
  ngOnInit(): void {
    this.lookups.appUsers().subscribe({
      next: (users) => this.users.set(users),
      error: () => this.users.set([]),
    });
    this.search();
  }

  /** Validation error for the filter form. */
  readonly error = signal<string | null>(null);
  /** Failure message for the last query. */
  readonly loadError = signal<string | null>(null);
  readonly loading = signal(false);
  readonly rows = signal<TokenUsageDailyRow[]>([]);

  /** Sums of the rows currently displayed (the backend returns exactly the rows shown). */
  readonly totals = computed(() => sumRows(this.rows()));

  form: TokenUsageFilterForm = readSaved() ?? defaultForm();

  /** Validates the range, saves the filters, and queries. Blocked (with an error) when the range is invalid. */
  search(): void {
    const { from, to } = this.form;
    if (!from || !to) {
      this.error.set('請選擇日期起訖');
      return;
    }
    if (from > to) {
      this.error.set('日期起不可晚於日期迄');
      return;
    }
    if (inclusiveDays(from, to) > MAX_RANGE_DAYS) {
      this.error.set(`查詢範圍最多 ${MAX_RANGE_DAYS} 天`);
      return;
    }
    this.error.set(null);

    const query = toQuery(this.form);
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(query));
    this.loadError.set(null);
    this.loading.set(true);
    this.service.query(query).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.rows.set([]);
        this.loading.set(false);
        this.loadError.set('無法取得用量資料，請稍後再試');
      },
    });
  }

  /** Back to defaults (last 7 Taipei days, other fields blank) and query with them, so the table matches the form. */
  reset(): void {
    this.form = defaultForm();
    this.error.set(null);
    this.search();
  }
}

function sumRows(rows: TokenUsageDailyRow[]): DailyTotals {
  return rows.reduce<DailyTotals>(
    (t, r) => ({
      tokensIn: t.tokensIn + r.tokensIn,
      cacheWrite5mTokens: t.cacheWrite5mTokens + r.cacheWrite5mTokens,
      cacheWrite1hTokens: t.cacheWrite1hTokens + r.cacheWrite1hTokens,
      cacheReadTokens: t.cacheReadTokens + r.cacheReadTokens,
      tokensOut: t.tokensOut + r.tokensOut,
      costUsd: t.costUsd + r.costUsd,
    }),
    { tokensIn: 0, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 0, tokensOut: 0, costUsd: 0 },
  );
}

function defaultForm(): TokenUsageFilterForm {
  const to = taipeiToday();
  return { userId: null, from: addDays(to, -6), to, project: '', model: '' };
}

/** Restores the saved filters, or null when nothing (or something unreadable) is saved. */
function readSaved(): TokenUsageFilterForm | null {
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as TokenUsageQuery;
    if (!saved.usageDateFrom || !saved.usageDateTo) return null;
    return {
      userId: saved.userId ?? null,
      from: parseIso(saved.usageDateFrom),
      to: parseIso(saved.usageDateTo),
      project: saved.project ?? '',
      model: saved.model ?? '',
    };
  } catch {
    return null;
  }
}

function toQuery(form: TokenUsageFilterForm): TokenUsageQuery {
  return {
    userId: blankToNull(form.userId),
    usageDateFrom: form.from ? toIso(form.from) : null,
    usageDateTo: form.to ? toIso(form.to) : null,
    project: blankToNull(form.project),
    model: blankToNull(form.model),
  };
}

function blankToNull(value: string | null): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed ? trimmed : null;
}

/** Number of calendar days in [from, to], both ends inclusive. Uses UTC math so DST never shifts the count. */
function inclusiveDays(from: Date, to: Date): number {
  const ms = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round(ms / 86_400_000) + 1;
}
