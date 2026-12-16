import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { CourseGroup, CourseGroupQuery } from '../../../core/models/course-group.model';
import { CourseGroupService } from '../../../core/services/course-group.service';

export const FILTERS_KEY = 'course-group-list-filters';

@Component({
  selector: 'app-course-group-list',
  imports: [FormsModule, RouterLink, ButtonModule, ConfirmDialogModule, DrawerModule, InputTextModule, TableModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './course-group-list.html',
  styleUrl: './course-group-list.scss',
})
export class CourseGroupList implements OnInit {
  private readonly service = inject(CourseGroupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<CourseGroup[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  filters: CourseGroupQuery = readSession<CourseGroupQuery>(FILTERS_KEY) ?? { keyword: null };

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
        this.items.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得課程群組資料' });
      },
    });
  }

  search(): void {
    this.filters = { keyword: this.filters.keyword?.trim() || null };
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
    this.drawerVisible.set(false);
    this.load();
  }

  resetFilters(): void {
    this.filters = { keyword: null };
    sessionStorage.removeItem(FILTERS_KEY);
    this.load();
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
          error: (err: { status?: number }) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? '此課程群組仍被參照，無法刪除' : item.description,
            }),
        }),
    });
  }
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
