import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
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
import { AppUser, AppUserQuery } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';

export const FILTERS_KEY = 'app-user-list-filters';

@Component({
  selector: 'app-app-user-list',
  imports: [DatePipe, FormsModule, RouterLink, ButtonModule, CheckboxModule, ConfirmDialogModule, DrawerModule,
    InputTextModule, TableModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './app-user-list.html',
  styleUrl: './app-user-list.scss',
})
export class AppUserList implements OnInit {
  private readonly service = inject(AppUserService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<AppUser[]>([]);
  readonly loading = signal(false);
  readonly drawerVisible = signal(false);

  filters: AppUserQuery = readSession<AppUserQuery>(FILTERS_KEY) ?? { keyword: null, isActive: null };

  ngOnInit(): void {
    this.load();
  }

  activeFilterCount(): number {
    return Object.values(this.filters).filter((v) => v !== null && v !== undefined && v !== '').length;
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
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得使用者資料' });
      },
    });
  }

  search(): void {
    this.filters = {
      keyword: this.filters.keyword?.trim() || null,
      isActive: this.filters.isActive ? true : null, // unchecked = no filter
    };
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(this.filters));
    this.drawerVisible.set(false);
    this.load();
  }

  resetFilters(): void {
    this.filters = { keyword: null, isActive: null };
    sessionStorage.removeItem(FILTERS_KEY);
    this.load();
  }

  confirmDelete(item: AppUser): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除使用者「${escapeHtml(item.userId)}」？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.userId).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.userId });
            this.load();
          },
          error: (err: { status?: number }) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? '此使用者仍被其他資料參照，無法刪除' : item.userId,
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
