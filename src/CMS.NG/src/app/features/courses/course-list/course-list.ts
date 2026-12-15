import { Component, OnInit, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule, TablePageEvent } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { Course, CourseQuery } from '../../../core/models/course.model';
import { CourseGroupLookup } from '../../../core/models/course-group.model';
import { PartnerLookup } from '../../../core/models/partner.model';
import { PublishStatusLookup } from '../../../core/models/publish-status.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { parseIso, toIso } from '../../../core/utils/date.util';

export const FILTERS_KEY = 'course-list-filters';
export const SORT_KEY = 'course-list-sort';
export const PAGE_KEY = 'course-list-page';

interface SortState {
  sortField: string;
  sortOrder: number;
}

interface PageState {
  first: number;
  rows: number;
}

/** Tri-state options for canRepeat: null = 不限. */
export const TRI_STATE_OPTIONS: { label: string; value: boolean | null }[] = [
  { label: '不限', value: null },
  { label: '是', value: true },
  { label: '否', value: false },
];

@Component({
  selector: 'app-course-list',
  imports: [
    DecimalPipe,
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
  templateUrl: './course-list.html',
  styleUrl: './course-list.scss',
})
export class CourseList implements OnInit {
  private readonly service = inject(CourseService);
  private readonly lookups = inject(LookupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly rows = signal<Course[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);
  readonly triState = TRI_STATE_OPTIONS;

  partners: PartnerLookup[] = [];
  courseGroups: CourseGroupLookup[] = [];
  publishStatuses: PublishStatusLookup[] = [];

  filters: CourseQuery = readSession<CourseQuery>(FILTERS_KEY) ?? emptyFilters();
  sort: SortState = readSession<SortState>(SORT_KEY) ?? { sortField: 'displayOrder', sortOrder: 1 };
  page: PageState = readSession<PageState>(PAGE_KEY) ?? { first: 0, rows: 20 };

  ngOnInit(): void {
    forkJoin({
      partners: this.lookups.partners(),
      courseGroups: this.lookups.courseGroups(),
      publishStatuses: this.lookups.publishStatuses(),
    }).subscribe({
      next: ({ partners, courseGroups, publishStatuses }) => {
        this.partners = partners;
        this.courseGroups = courseGroups;
        this.publishStatuses = publishStatuses;
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得下拉選單資料' }),
    });
    this.load();
  }

  get hasActiveFilters(): boolean {
    const f = this.filters;
    return !!f.keyword?.trim() || f.partnerPkid != null || f.courseGroupPkid != null
      || f.publishStatusPkid != null || !!f.scheduleOnFrom || !!f.scheduleOnTo
      || !!f.scheduleOffFrom || !!f.scheduleOffTo || f.canRepeat != null;
  }

  /** ISO string → Date for p-datepicker. */
  dateOf(s: string | null | undefined): Date | null {
    return s ? parseIso(s) : null;
  }

  /** Date from p-datepicker → ISO string for the query. */
  isoOf(d: Date | null): string | null {
    return d ? toIso(d) : null;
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
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得課程資料' });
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

  confirmDelete(item: Course): void {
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
              detail: err.status === 409 ? (err.error?.message ?? '無法刪除') : '請稍後再試',
            }),
        }),
    });
  }
}

function emptyFilters(): CourseQuery {
  return {
    keyword: null,
    partnerPkid: null,
    courseGroupPkid: null,
    publishStatusPkid: null,
    scheduleOnFrom: null,
    scheduleOnTo: null,
    scheduleOffFrom: null,
    scheduleOffTo: null,
    canRepeat: null,
  };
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
