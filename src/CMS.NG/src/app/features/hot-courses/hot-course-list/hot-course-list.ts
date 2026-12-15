import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule, TablePageEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { CourseLookup, HotCourse, HotCourseQuery } from '../../../core/models/hot-course.model';
import { HotCourseService } from '../../../core/services/hot-course.service';
import { LookupService } from '../../../core/services/lookup.service';

export const FILTERS_KEY = 'hot-course-list-filters';
export const SORT_KEY = 'hot-course-list-sort';
export const PAGE_KEY = 'hot-course-list-page';

interface SortState {
  sortField: string;
  sortOrder: number;
}

interface PageState {
  first: number;
  rows: number;
}

/** Tri-state options for enable: null = 不限. */
export const ENABLE_OPTIONS: { label: string; value: boolean | null }[] = [
  { label: '不限', value: null },
  { label: '啟用', value: true },
  { label: '停用', value: false },
];

@Component({
  selector: 'app-hot-course-list',
  imports: [
    FormsModule,
    RouterLink,
    ButtonModule,
    ConfirmDialogModule,
    DrawerModule,
    InputTextModule,
    SelectModule,
    TableModule,
    TagModule,
    TooltipModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './hot-course-list.html',
  styleUrl: './hot-course-list.scss',
})
export class HotCourseList implements OnInit {
  private readonly service = inject(HotCourseService);
  private readonly lookups = inject(LookupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  /** Query param `?coursePkid=` from the Course list/detail; overrides the saved filter. */
  readonly coursePkid = input<string>();

  readonly rows = signal<HotCourse[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);
  readonly courses = signal<CourseLookup[]>([]);
  readonly enableOptions = ENABLE_OPTIONS;

  filters: HotCourseQuery = readSession<HotCourseQuery>(FILTERS_KEY) ?? emptyFilters();
  sort: SortState = readSession<SortState>(SORT_KEY) ?? { sortField: 'displayOrder', sortOrder: 1 };
  page: PageState = readSession<PageState>(PAGE_KEY) ?? { first: 0, rows: 20 };

  ngOnInit(): void {
    const incoming = Number(this.coursePkid());
    if (incoming > 0) {
      this.filters = { ...emptyFilters(), coursePkid: incoming };
      sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
      this.page = { first: 0, rows: this.page.rows };
      sessionStorage.setItem(PAGE_KEY, JSON.stringify(this.page));
    }

    this.lookups.courses().subscribe({
      next: (courses) => this.courses.set(courses),
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得課程下拉選單' }),
    });
    this.load();
  }

  get hasActiveFilters(): boolean {
    const f = this.filters;
    return !!f.keyword?.trim() || f.coursePkid != null || f.enable != null;
  }

  /** New-row link keeps the filtered course, so 新增 from a course's list preselects it. */
  get newQueryParams(): { coursePkid: number } | null {
    return this.filters.coursePkid != null ? { coursePkid: this.filters.coursePkid } : null;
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
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得熱門課程資料' });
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

  confirmDelete(item: HotCourse): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除主代碼 <b>${item.pkid}</b>「${escapeHtml(item.courseId)}」？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.courseId });
            this.load();
          },
          error: (err: HttpErrorResponse) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? (err.error?.message ?? '無法刪除') : '此資料可能仍被使用，請稍後再試',
            }),
        }),
    });
  }
}

function emptyFilters(): HotCourseQuery {
  return { keyword: null, coursePkid: null, enable: null };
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
