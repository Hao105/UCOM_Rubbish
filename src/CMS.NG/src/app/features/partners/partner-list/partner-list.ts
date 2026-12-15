import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService, SortEvent } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule, TablePageEvent } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { Partner, PartnerQuery } from '../../../core/models/partner.model';
import { PartnerService } from '../../../core/services/partner.service';

export const FILTERS_KEY = 'partner-list-filters';
export const SORT_KEY = 'partner-list-sort';
export const PAGE_KEY = 'partner-list-page';

interface SortState {
  sortField: string;
  sortOrder: number;
}

interface PageState {
  first: number;
  rows: number;
}

@Component({
  selector: 'app-partner-list',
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
  templateUrl: './partner-list.html',
  styleUrl: './partner-list.scss',
})
export class PartnerList implements OnInit {
  private readonly service = inject(PartnerService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly rows = signal<Partner[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  filters: PartnerQuery = readSession<PartnerQuery>(FILTERS_KEY) ?? emptyFilters();
  sort: SortState = readSession<SortState>(SORT_KEY) ?? { sortField: 'displayOrder', sortOrder: 1 };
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
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得合作廠商資料' });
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

  confirmDelete(item: Partner): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除主代碼 <b>${item.pkid}</b>「${escapeHtml(item.name)}」？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.name });
            this.load();
          },
          error: () =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: '此合作廠商可能已被課程、認證、促銷活動或課程群組使用',
            }),
        }),
    });
  }
}

function emptyFilters(): PartnerQuery {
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
