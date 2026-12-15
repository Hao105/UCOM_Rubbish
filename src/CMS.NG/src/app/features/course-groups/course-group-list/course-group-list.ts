import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule, TablePageEvent } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { CourseGroup, CourseGroupQuery } from '../../../core/models/course-group.model';
import { CourseGroupService } from '../../../core/services/course-group.service';

export const FILTERS_KEY = 'course-group-list-filters';
export const SORT_KEY = 'course-group-list-sort';
export const PAGE_KEY = 'course-group-list-page';

interface SortState {
  sortField: string;
  sortOrder: number;
}

interface PageState {
  first: number;
  rows: number;
}

@Component({
  selector: 'app-course-group-list',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    ConfirmDialogModule,
    DrawerModule,
    InputTextModule,
    TableModule,
    TooltipModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './course-group-list.html',
  styleUrl: './course-group-list.scss',
})
export class CourseGroupList implements OnInit {
  private readonly service = inject(CourseGroupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly rows = signal<CourseGroup[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  filters: CourseGroupQuery = readSession<CourseGroupQuery>(FILTERS_KEY) ?? emptyFilters();
  sort: SortState = readSession<SortState>(SORT_KEY) ?? { sortField: 'pkid', sortOrder: 1 };
  page: PageState = readSession<PageState>(PAGE_KEY) ?? { first: 0, rows: 20 };

  ngOnInit(): void {
    this.load();
  }

  get hasActiveFilters(): boolean {
    return !!this.filters.keyword?.trim();
  }

  load(): void {
    this.loading.set(true);
    this.service.query(this.filters).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得課程群組資料' });
      },
    });
  }

  search(): void {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
    this.onPage({ first: 0, rows: this.page.rows });
    this.drawerVisible.set(false);
    this.load();
  }

  resetFilters(): void {
    this.filters = emptyFilters();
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

  confirmDelete(item: CourseGroup): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除主代碼 <b>${item.pkid}</b>「${escapeHtml(item.description)}」？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.description });
            this.load();
          },
          error: (err: HttpErrorResponse) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? (err.error?.message ?? '無法刪除') : '請稍後再試',
            }),
        }),
    });
  }
}

function emptyFilters(): CourseGroupQuery {
  return { keyword: null };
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
