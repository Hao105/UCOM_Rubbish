import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin, switchMap } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DatePickerModule } from 'primeng/datepicker';
import { DrawerModule } from 'primeng/drawer';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { Course, CourseQuery } from '../../../core/models/course.model';
import { LookupItem } from '../../../core/models/lookup.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { toDate, toIso } from '../../../core/utils/date-only';
import {
  EditableField, applyInlinePatch, isEditableField, isUnchanged, normalizeInlineValue, toCourseRequest, validateInlineValue,
} from './course-inline-edit';

export const FILTERS_KEY = 'course-list-filters';

@Component({
  selector: 'app-course-list',
  imports: [DecimalPipe, FormsModule, RouterLink, ButtonModule, CheckboxModule, ConfirmDialogModule, DatePickerModule,
    DrawerModule, InputNumberModule, InputTextModule, SelectModule, TableModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './course-list.html',
  styleUrl: './course-list.scss',
})
export class CourseList implements OnInit {
  private readonly service = inject(CourseService);
  private readonly lookups = inject(LookupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<Course[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  partners: LookupItem[] = [];
  courseGroups: LookupItem[] = [];
  publishStatuses: LookupItem[] = [];
  jobCategories: LookupItem[] = [];

  filters: CourseQuery = readSession<CourseQuery>(FILTERS_KEY) ?? emptyFilters();

  /** In-place edit state: at most one cell is in edit mode. */
  editing: { pkid: number; field: EditableField } | null = null;
  draft: unknown = null;
  editError: string | null = null;
  saving = false;

  ngOnInit(): void {
    forkJoin({
      partners: this.lookups.partners(),
      courseGroups: this.lookups.courseGroups(),
      publishStatuses: this.lookups.publishStatuses(),
      jobCategories: this.lookups.jobCategories(),
    }).subscribe((l) => {
      this.partners = l.partners;
      this.courseGroups = l.courseGroups;
      this.publishStatuses = l.publishStatuses;
      this.jobCategories = l.jobCategories;
    });
    this.load();
  }

  activeFilterCount(): number {
    return Object.entries(this.filters).filter(([, v]) => v !== null && v !== undefined && v !== '').length;
  }

  load(): void {
    this.loading.set(true);
    this.service.query(this.filters).subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得課程資料' });
      },
    });
  }

  search(): void {
    this.filters = normalize(this.filters);
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
    this.drawerVisible.set(false);
    this.load();
  }

  resetFilters(): void {
    this.filters = emptyFilters();
    sessionStorage.removeItem(FILTERS_KEY);
    this.load();
  }

  /** Date-picker bridge: filters store ISO strings, PrimeNG binds Date objects. */
  dateOf(iso: string | null | undefined): Date | null {
    return toDate(iso);
  }

  setDate(field: DateField, value: Date | null): void {
    this.filters = { ...this.filters, [field]: toIso(value) };
  }

  // ---- in-place editing -------------------------------------------------

  /** Double-click starts editing. Single click does nothing. Read-only columns never reach here. */
  startEdit(row: Course, field: string): void {
    if (!isEditableField(field) || this.saving) return;
    this.editing = { pkid: row.pkid, field };
    this.draft = field === 'scheduleOn' || field === 'scheduleOff' ? toDate(row[field]) : row[field];
    this.editError = null;
  }

  isEditing(row: Course, field: string): boolean {
    return this.editing?.pkid === row.pkid && this.editing?.field === field;
  }

  cancelEdit(): void {
    this.stopEditing();
  }

  /**
   * Saves the one edited cell (on blur, Enter, or a picker/checkbox change).
   * Validation failures keep the editor open. Server failures close it and leave the row as it was.
   */
  commit(row: Course): void {
    const edit = this.editing;
    if (!edit || edit.pkid !== row.pkid || this.saving) return;

    const error = validateInlineValue(edit.field, this.draft, row);
    if (error) {
      this.editError = error;
      return;
    }
    const value = normalizeInlineValue(edit.field, this.draft);
    if (isUnchanged(edit.field, value, row)) {
      this.stopEditing();
      return;
    }

    this.saving = true;
    // Load the full record first: PUT replaces the n-n job categories, so they must be carried over.
    this.service.get(row.pkid).pipe(
      switchMap((course) => this.service.update(toCourseRequest(course, edit.field, value))),
    ).subscribe({
      next: () => {
        this.saving = false;
        this.items.update((rows) => rows.map((r) =>
          r.pkid === row.pkid ? applyInlinePatch(r, edit.field, value, this.publishStatuses) : r));
        this.stopEditing();
        this.messages.add({ severity: 'success', summary: '已儲存', detail: row.title });
      },
      error: (err: HttpErrorResponse) => {
        this.saving = false;
        this.stopEditing(); // the row was never changed locally, so the previous value is shown again
        const apiMessage = (err.error as { message?: string } | null)?.message;
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: apiMessage ?? '請稍後再試' });
      },
    });
  }

  private stopEditing(): void {
    this.editing = null;
    this.draft = null;
    this.editError = null;
  }

  confirmDelete(item: Course): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除課程「${escapeHtml(item.title)}」？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.title });
            this.load();
          },
          error: (err: { status?: number }) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? '此課程仍被其他資料參照，無法刪除' : item.title,
            }),
        }),
    });
  }
}

export type DateField = 'scheduleOnFrom' | 'scheduleOnTo' | 'scheduleOffFrom' | 'scheduleOffTo';

function emptyFilters(): CourseQuery {
  return {
    keyword: null, partnerPkid: null, courseGroupPkid: null, publishStatusPkid: null, jobCategoryPkid: null,
    scheduleOnFrom: null, scheduleOnTo: null, scheduleOffFrom: null, scheduleOffTo: null, canRepeat: null,
  };
}

/** Unchecked checkbox means "no filter": send null, never false. Blank text means no filter. */
function normalize(f: CourseQuery): CourseQuery {
  return {
    ...f,
    keyword: f.keyword?.trim() || null,
    canRepeat: f.canRepeat ? true : null,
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
