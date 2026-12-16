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
import { Partner, PartnerQuery } from '../../../core/models/partner.model';
import { PartnerService } from '../../../core/services/partner.service';

export const FILTERS_KEY = 'partner-list-filters';

@Component({
  selector: 'app-partner-list',
  imports: [FormsModule, RouterLink, ButtonModule, ConfirmDialogModule, DrawerModule, InputTextModule, TableModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './partner-list.html',
  styleUrl: './partner-list.scss',
})
export class PartnerList implements OnInit {
  private readonly service = inject(PartnerService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<Partner[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  filters: PartnerQuery = readSession<PartnerQuery>(FILTERS_KEY) ?? { keyword: null };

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
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得原廠資料' });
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
          error: (err: { status?: number }) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? '此原廠仍被課程參照，無法刪除' : item.name,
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
