import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { MenuItem } from '../../../core/models/menu-item.model';
import { MenuItemService } from '../../../core/services/menu-item.service';

@Component({
  selector: 'app-menu-item-list',
  imports: [RouterLink, ButtonModule, ConfirmDialogModule, TableModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './menu-item-list.html',
  styleUrl: './menu-item-list.scss',
})
export class MenuItemList implements OnInit {
  private readonly service = inject(MenuItemService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly items = signal<MenuItem[]>([]);
  readonly loading = signal(false);

  /** Parent label per row, so the flat list still shows the tree. */
  readonly labelById = computed(() => new Map(this.items().map((i) => [i.pkid, `${i.labelZh} ${i.labelEn}`])));

  ngOnInit(): void {
    this.load();
  }

  parentLabel(item: MenuItem): string {
    return item.parentId === null ? '—（頂層群組）' : (this.labelById().get(item.parentId) ?? String(item.parentId));
  }

  load(): void {
    this.loading.set(true);
    this.service.getAll().subscribe({
      next: (rows) => {
        this.items.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得選單項目' });
      },
    });
  }

  confirmDelete(item: MenuItem): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除選單項目 <b>${escapeHtml(item.labelZh)} ${escapeHtml(item.labelEn)}</b>？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.labelEn });
            this.load();
          },
          error: (err: HttpErrorResponse) =>
            this.messages.add({
              severity: 'error',
              summary: '刪除失敗',
              detail: err.status === 409 ? (err.error?.message ?? '此項目無法刪除') : '請稍後再試',
            }),
        }),
    });
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
