import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule, TablePageEvent } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { SortEvent } from 'primeng/api';
import { AppUser, AppUserQuery } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';
import { LookupService } from '../../../core/services/lookup.service';
import { parseIso, toIso } from '../../../core/utils/date.util';

export const FILTERS_KEY = 'app-user-list-filters';
export const SORT_KEY = 'app-user-list-sort';
export const PAGE_KEY = 'app-user-list-page';

interface SortState {
  sortField: string;
  sortOrder: number;
}

interface PageState {
  first: number;
  rows: number;
}

/** Tri-state options for isActive: null = 不限. */
export const TRI_STATE_OPTIONS: { label: string; value: boolean | null }[] = [
  { label: '不限', value: null },
  { label: '是', value: true },
  { label: '否', value: false },
];

@Component({
  selector: 'app-app-user-list',
  imports: [
    DatePipe,
    FormsModule,
    RouterLink,
    ButtonModule,
    ConfirmDialogModule,
    DatePickerModule,
    DrawerModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TooltipModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './app-user-list.html',
  styleUrl: './app-user-list.scss',
})
export class AppUserList implements OnInit {
  private readonly service = inject(AppUserService);
  private readonly lookups = inject(LookupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly users = signal<AppUser[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);
  readonly roleOptions = signal<{ roleId: string; label: string }[]>([]);
  readonly triState = TRI_STATE_OPTIONS;

  filters: AppUserQuery = readSession<AppUserQuery>(FILTERS_KEY) ?? emptyFilters();
  sort: SortState = readSession<SortState>(SORT_KEY) ?? { sortField: 'userId', sortOrder: 1 };
  page: PageState = readSession<PageState>(PAGE_KEY) ?? { first: 0, rows: 20 };

  // Fields rather than template expressions, so ngModel does not see a new Date on every change detection.
  updatedFrom: Date | null = this.filters.passwordUpdatedFrom ? parseIso(this.filters.passwordUpdatedFrom) : null;
  updatedTo: Date | null = this.filters.passwordUpdatedTo ? parseIso(this.filters.passwordUpdatedTo) : null;

  ngOnInit(): void {
    this.lookups.appRoles().subscribe({
      next: (roles) =>
        this.roleOptions.set(roles.map((r) => ({ roleId: r.roleId, label: `${r.roleName} (${r.roleId})` }))),
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得角色選單' }),
    });
    this.load();
  }

  get hasActiveFilters(): boolean {
    const f = this.filters;
    return !!f.keyword?.trim() || f.isActive != null || !!f.roleId
      || !!f.passwordUpdatedFrom || !!f.passwordUpdatedTo;
  }

  load(): void {
    this.loading.set(true);
    this.service.query(this.filters).subscribe({
      next: (rows) => {
        this.users.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得使用者資料' });
      },
    });
  }

  search(): void {
    this.filters.passwordUpdatedFrom = this.updatedFrom ? toIso(this.updatedFrom) : null;
    this.filters.passwordUpdatedTo = this.updatedTo ? toIso(this.updatedTo) : null;
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
    this.onPage({ first: 0, rows: this.page.rows });
    this.drawerVisible.set(false);
    this.load();
  }

  resetFilters(): void {
    this.filters = emptyFilters();
    this.updatedFrom = null;
    this.updatedTo = null;
    sessionStorage.removeItem(FILTERS_KEY);
    this.onPage({ first: 0, rows: this.page.rows });
    this.load();
  }

  onSort(event: SortEvent): void {
    if (!event.field) return;
    this.sort = { sortField: event.field, sortOrder: event.order ?? 1 };
    sessionStorage.setItem(SORT_KEY, JSON.stringify(this.sort));
  }

  onPage(event: TablePageEvent): void {
    this.page = { first: event.first, rows: event.rows };
    sessionStorage.setItem(PAGE_KEY, JSON.stringify(this.page));
  }

  confirmDelete(user: AppUser): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除主代碼 <b>${user.pkid}</b>「${escapeHtml(user.userId)}」？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(user.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: user.userId });
            this.load();
          },
          error: () =>
            this.messages.add({ severity: 'error', summary: '刪除失敗', detail: user.userId }),
        }),
    });
  }
}

function emptyFilters(): AppUserQuery {
  return { keyword: null, isActive: null, roleId: null, passwordUpdatedFrom: null, passwordUpdatedTo: null };
}

function readSession<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
