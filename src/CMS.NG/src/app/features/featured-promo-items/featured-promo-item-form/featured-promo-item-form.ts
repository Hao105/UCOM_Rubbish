import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import {
  FeaturedPromoItem,
  FeaturedPromoItemRequest,
  TrainingCenterLookup,
} from '../../../core/models/featured-promo-item.model';
import { FeaturedPromoItemService } from '../../../core/services/featured-promo-item.service';
import { LookupService } from '../../../core/services/lookup.service';
import { parseIso, toIso } from '../../../core/utils/date.util';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';
import { CLIPBOARD_KEY } from '../featured-promo-item-list/featured-promo-item-list';

export const MIN_SLOT = 1;
export const MAX_SLOT = 3;

@Component({
  selector: 'app-featured-promo-item-form',
  imports: [ReactiveFormsModule, ButtonModule, DatePickerModule, InputTextModule, SelectModule, TextareaModule, RowAuditBadge],
  templateUrl: './featured-promo-item-form.html',
  styleUrl: './featured-promo-item-form.scss',
})
export class FeaturedPromoItemForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(FeaturedPromoItemService);
  private readonly lookups = inject(LookupService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /featured-promo-items/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  readonly looking = signal(false);
  /** Shown read-only on edit; IDENTITY on create. */
  readonly pkid = signal<number | null>(null);
  readonly centers = signal<TrainingCenterLookup[]>([]);
  /** Topic of the Promotion2 row found by the last PromoCode lookup (hint only). */
  readonly promoTopic = signal<string | null>(null);
  readonly hasClipboard = signal(readClipboard() !== null);

  readonly centerOptions = computed(() =>
    this.centers().map((c) => ({ label: c.name, value: c.pkid })),
  );

  readonly form = this.fb.nonNullable.group({
    scheduleOn: [null as Date | null, Validators.required],
    trainingCenterPkid: [null as number | null, Validators.required],
    slot: [MIN_SLOT, [Validators.required, Validators.min(MIN_SLOT), Validators.max(MAX_SLOT)]],
    promoCode: ['', [Validators.required, Validators.maxLength(30)]],
    /** Set by the PromoCode lookup; cleared when the code is edited. */
    promotionPkid: [null as number | null, Validators.required],
    topic: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.required, Validators.maxLength(300)]],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  get slotValue(): number {
    return this.form.controls.slot.value;
  }

  ngOnInit(): void {
    const item$: Observable<FeaturedPromoItem | null> = this.isEdit
      ? this.service.get(Number(this.id()))
      : of(null);

    forkJoin({ centers: this.lookups.trainingCenters(), item: item$ }).subscribe({
      next: ({ centers, item }) => {
        this.centers.set(centers);
        if (item) {
          this.pkid.set(item.pkid);
          this.patchFields(item);
        }
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
    });
  }

  isInvalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  /** Slot +/− : + moves the slot down (1 → 2), − moves it up (2 → 1). Clamped to 1–3. */
  adjustSlot(delta: number): void {
    const next = Math.min(MAX_SLOT, Math.max(MIN_SLOT, this.slotValue + delta));
    this.form.controls.slot.setValue(next);
    this.form.controls.slot.markAsDirty();
  }

  /** Any edit to PromoCode invalidates the previous lookup. */
  promoChanged(): void {
    this.form.controls.promotionPkid.setValue(null);
    this.promoTopic.set(null);
  }

  lookupPromo(): void {
    const code = this.form.controls.promoCode.value.trim();
    if (!code) {
      this.form.controls.promoCode.markAsTouched();
      return;
    }

    this.looking.set(true);
    this.service.findPromotion(code).subscribe({
      next: (promo) => {
        this.looking.set(false);
        this.form.patchValue({ promoCode: promo.promoCode, promotionPkid: promo.pkid });
        this.promoTopic.set(promo.topic);
      },
      error: (err: HttpErrorResponse) => {
        this.looking.set(false);
        this.promoChanged();
        const detail = err.status === 404 ? `查無 PromoCode「${code}」` : '請稍後再試';
        this.messages.add({ severity: 'warn', summary: '查詢失敗', detail });
      },
    });
  }

  /** New form: load the row previously copied from the list. */
  pasteFromClipboard(): void {
    const item = readClipboard();
    if (!item) {
      this.messages.add({ severity: 'warn', summary: '剪貼簿是空的', detail: '請先在列表中按「複製」' });
      return;
    }
    this.patchFields(item);
    this.messages.add({ severity: 'success', summary: '已貼上', detail: item.promoCode });
  }

  save(): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || !v.scheduleOn || v.trainingCenterPkid === null || v.promotionPkid === null) {
      this.form.markAllAsTouched();
      return;
    }

    const request: FeaturedPromoItemRequest = {
      pkid: this.pkid() ?? 0,
      scheduleOn: toIso(v.scheduleOn),
      trainingCenterPkid: v.trainingCenterPkid,
      slot: v.slot,
      promotionPkid: v.promotionPkid,
      topic: v.topic.trim(),
      description: v.description.trim(),
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: () => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: `${request.scheduleOn} 時段 ${request.slot}` });
        this.router.navigate(['/featured-promo-items']).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = err.status === 409 ? (err.error?.message ?? '同一時段已有上稿項目') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/featured-promo-items']).catch((err: unknown) => console.error(err));
  }

  private patchFields(item: FeaturedPromoItem): void {
    this.form.patchValue({
      scheduleOn: parseIso(item.scheduleOn),
      trainingCenterPkid: item.trainingCenterPkid,
      slot: item.slot,
      promoCode: item.promoCode,
      promotionPkid: item.promotionPkid,
      topic: item.topic,
      description: item.description,
    });
    this.promoTopic.set(null);
  }
}

function readClipboard(): FeaturedPromoItem | null {
  try {
    const raw = sessionStorage.getItem(CLIPBOARD_KEY);
    return raw ? (JSON.parse(raw) as FeaturedPromoItem) : null;
  } catch {
    return null;
  }
}
