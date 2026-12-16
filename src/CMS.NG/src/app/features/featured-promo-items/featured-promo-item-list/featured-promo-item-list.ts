import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TooltipModule } from 'primeng/tooltip';
import {
  FeaturedPromoItem,
  FeaturedPromoItemQuery,
  TrainingCenterLookup,
} from '../../../core/models/featured-promo-item.model';
import { FeaturedPromoItemService } from '../../../core/services/featured-promo-item.service';
import { LookupService } from '../../../core/services/lookup.service';
import { parseIso, toIso } from '../../../core/utils/date.util';

export const FILTERS_KEY = 'featured-promo-item-list-filters';
/** Copy/paste buffer shared with the New form. */
export const CLIPBOARD_KEY = 'featured-promo-item-clipboard';

interface ListFilters {
  trainingCenterPkid: number | null;
  /** 'yyyy-MM-dd'; any day of the wanted week. */
  weekOf: string;
}

/** Monday 00:00 of the week containing d (week runs Monday–Sunday). */
export function weekStart(d: Date): Date {
  const back = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back);
}

/** Sunday of the week containing d. */
export function weekEnd(d: Date): Date {
  const s = weekStart(d);
  return new Date(s.getFullYear(), s.getMonth(), s.getDate() + 6);
}

@Component({
  selector: 'app-featured-promo-item-list',
  imports: [RouterLink, ButtonModule, ConfirmDialogModule, TableModule, TabsModule, TooltipModule],
  providers: [ConfirmationService],
  templateUrl: './featured-promo-item-list.html',
  styleUrl: './featured-promo-item-list.scss',
})
export class FeaturedPromoItemList implements OnInit {
  private readonly service = inject(FeaturedPromoItemService);
  private readonly lookups = inject(LookupService);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);

  readonly rows = signal<FeaturedPromoItem[]>([]);
  readonly loading = signal(false);
  readonly centers = signal<TrainingCenterLookup[]>([]);
  readonly filters = signal<ListFilters>(readFilters());

  /** e.g. "2026-12-14 ～ 2026-12-20" */
  readonly weekLabel = computed(() => {
    const d = parseIso(this.filters().weekOf);
    return `${toIso(weekStart(d))} ～ ${toIso(weekEnd(d))}`;
  });

  ngOnInit(): void {
    this.lookups.trainingCenters().subscribe({
      next: (list) => {
        this.centers.set(list);
        const current = this.filters().trainingCenterPkid;
        if (current === null || !list.some((c) => c.pkid === current)) {
          this.setFilter({ trainingCenterPkid: list[0]?.pkid ?? null });
        }
        this.load();
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得訓練中心' }),
    });
  }

  /** Tab click: show the selected TrainingCenter. */
  selectCenter(value: string | number | undefined): void {
    const pkid = Number(value);
    if (pkid === this.filters().trainingCenterPkid) return;
    this.setFilter({ trainingCenterPkid: pkid });
    this.load();
  }

  shiftWeek(weeks: number): void {
    const d = parseIso(this.filters().weekOf);
    d.setDate(d.getDate() + 7 * weeks);
    this.setFilter({ weekOf: toIso(d) });
    this.load();
  }

  thisWeek(): void {
    this.setFilter({ weekOf: toIso(new Date()) });
    this.load();
  }

  load(): void {
    const f = this.filters();
    const query: FeaturedPromoItemQuery = { trainingCenterPkid: f.trainingCenterPkid, weekOf: f.weekOf };
    this.loading.set(true);
    this.service.query(query).subscribe({
      next: (rows) => {
        this.rows.set(rows);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得上稿資料' });
      },
    });
  }

  /** Copy: keep the row in the clipboard so the New form can Paste it. */
  copy(item: FeaturedPromoItem): void {
    sessionStorage.setItem(CLIPBOARD_KEY, JSON.stringify(item));
    this.messages.add({ severity: 'success', summary: '已複製', detail: `${item.scheduleOn} 時段 ${item.slot}` });
  }

  confirmDelete(item: FeaturedPromoItem): void {
    this.confirm.confirm({
      header: '確認刪除',
      message: `確定要刪除上稿項目 <b>${item.pkid}</b>（${item.scheduleOn}，時段 ${item.slot}，${escapeHtml(item.promoCode)}）？`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '刪除',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () =>
        this.service.delete(item.pkid).subscribe({
          next: () => {
            this.messages.add({ severity: 'success', summary: '已刪除', detail: item.promoCode });
            this.load();
          },
          error: () => this.messages.add({ severity: 'error', summary: '刪除失敗', detail: '請稍後再試' }),
        }),
    });
  }

  private setFilter(patch: Partial<ListFilters>): void {
    const next = { ...this.filters(), ...patch };
    this.filters.set(next);
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(next));
  }
}

function readFilters(): ListFilters {
  try {
    const raw = sessionStorage.getItem(FILTERS_KEY);
    if (raw) return JSON.parse(raw) as ListFilters;
  } catch {
    /* fall through to defaults */
  }
  return { trainingCenterPkid: null, weekOf: toIso(new Date()) };
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
