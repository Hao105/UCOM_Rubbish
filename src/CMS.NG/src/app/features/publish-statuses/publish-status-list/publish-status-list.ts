import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { PublishStatus, PublishStatusQuery } from '../../../core/models/publish-status.model';
import { PublishStatusService } from '../../../core/services/publish-status.service';

export const FILTERS_KEY = 'publish-status-list-filters';

@Component({
  selector: 'app-publish-status-list',
  imports: [FormsModule, RouterLink, ButtonModule, CheckboxModule, ConfirmDialogModule, DrawerModule, InputTextModule, TableModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './publish-status-list.html',
  styleUrl: './publish-status-list.scss',
})
export class PublishStatusList implements OnInit {
  private readonly service = inject(PublishStatusService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<PublishStatus[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  filters: PublishStatusQuery = readSession<PublishStatusQuery>(FILTERS_KEY) ?? emptyFilters();

  ngOnInit(): void {
    this.load();
  }

  get hasActiveFilters(): boolean {
    const f = this.filters;
    return !!f.keyword?.trim() || !!f.isDraft || !!f.isPublished || !!f.isDiscontinued;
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
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得上架狀態資料' });
      },
    });
  }

  search(): void {
    // An unchecked flag means 'no filter', not 'must be false'.
    this.filters = {
      keyword: this.filters.keyword?.trim() || null,
      isDraft: this.filters.isDraft || null,
      isPublished: this.filters.isPublished || null,
      isDiscontinued: this.filters.isDiscontinued || null,
    };
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
    this.drawerVisible.set(false);
    this.load();
  }

  resetFilters(): void {
    this.filters = emptyFilters();
    sessionStorage.removeItem(FILTERS_KEY);
    this.load();
  }

  confirmDelete(item: PublishStatus): void {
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
              detail: err.status === 409 ? '此上架狀態仍被課程參照，無法刪除' : item.description,
            }),
        }),
    });
  }
}

function emptyFilters(): PublishStatusQuery {
  return { keyword: null, isDraft: null, isPublished: null, isDiscontinued: null };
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
