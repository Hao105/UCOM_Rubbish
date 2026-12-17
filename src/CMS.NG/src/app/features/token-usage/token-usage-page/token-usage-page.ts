import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { TokenUsageService } from '../../../core/services/token-usage.service';
import { TokenUsageDailyRow, TokenUsageQuery } from '../../../core/models/token-usage.model';
import { addDays, parseIso, taipeiToday, toIso } from '../../../core/utils/date.util';

export const FILTERS_KEY = 'token-usage-filters';
export const MAX_RANGE_DAYS = 31;

/** Form state. Dates are local Dates; blank text inputs are ''. */
export interface TokenUsageFilterForm {
  userId: string;
  from: Date | null;
  to: Date | null;
  project: string;
  model: string;
}

@Component({
  selector: 'app-token-usage-page',
  imports: [FormsModule, ButtonModule, DatePickerModule, InputTextModule],
  templateUrl: './token-usage-page.html',
})
export class TokenUsagePage {
  private readonly service = inject(TokenUsageService);

  readonly error = signal<string | null>(null);
  readonly loading = signal(false);
  readonly rows = signal<TokenUsageDailyRow[]>([]);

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
    this.loading.set(true);
    this.service.query(query).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('無法取得用量資料，請稍後再試');
      },
    });
  }

  /** Back to defaults (last 7 Taipei days, other fields blank) and forget the saved filters. */
  reset(): void {
    this.form = defaultForm();
    this.error.set(null);
    sessionStorage.removeItem(FILTERS_KEY);
  }
}

function defaultForm(): TokenUsageFilterForm {
  const to = taipeiToday();
  return { userId: '', from: addDays(to, -6), to, project: '', model: '' };
}

/** Restores the saved filters, or null when nothing (or something unreadable) is saved. */
function readSaved(): TokenUsageFilterForm | null {
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as TokenUsageQuery;
    if (!saved.usageDateFrom || !saved.usageDateTo) return null;
    return {
      userId: saved.userId ?? '',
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

function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/** Number of calendar days in [from, to], both ends inclusive. Uses UTC math so DST never shifts the count. */
function inclusiveDays(from: Date, to: Date): number {
  const ms = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) - Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  return Math.round(ms / 86_400_000) + 1;
}
