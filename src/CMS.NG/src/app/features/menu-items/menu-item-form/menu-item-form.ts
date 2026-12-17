import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MenuItem, MenuItemRequest } from '../../../core/models/menu-item.model';
import { MenuItemService } from '../../../core/services/menu-item.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-menu-item-form',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, InputNumberModule, InputTextModule, SelectModule, RowAuditBadge],
  templateUrl: './menu-item-form.html',
  styleUrl: './menu-item-form.scss',
})
export class MenuItemForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(MenuItemService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /menu-items/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  /** Every item, so the parent dropdown can offer top-level groups. */
  readonly all = signal<MenuItem[]>([]);

  /** Top-level groups only: a leaf can sit under a group, never under another leaf. */
  readonly groupOptions = computed(() =>
    this.all()
      .filter((i) => i.parentId === null && i.route === null && i.pkid !== Number(this.id() ?? 0))
      .map((g) => ({ label: `${g.labelZh} ${g.labelEn}`, value: g.pkid })),
  );

  readonly form = this.fb.nonNullable.group({
    parentId: [null as number | null],
    labelEn: ['', [Validators.required, Validators.maxLength(100)]],
    labelZh: ['', [Validators.required, Validators.maxLength(100)]],
    // Enabled only under a parent group (see the constructor).
    route: [{ value: '', disabled: true }, [Validators.maxLength(200), Validators.pattern(/^\/.*/)]],
    icon: ['', [Validators.maxLength(100)]],
    sortOrder: [0, [Validators.required]],
    isActive: [true],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  protected get recordPkid(): number | null {
    return this.isEdit ? Number(this.id()) : null;
  }

  constructor() {
    // A top-level group has no route. Clear and disable the field, so a leftover invalid value cannot block save.
    const { parentId, route } = this.form.controls;
    parentId.valueChanges.pipe(takeUntilDestroyed()).subscribe((parent) => {
      if (parent === null) {
        route.reset();
        route.disable();
      } else {
        route.enable();
      }
    });
  }

  ngOnInit(): void {
    this.service.getAll().subscribe({
      next: (rows) => {
        this.all.set(rows);
        if (this.isEdit) this.loadItem(Number(this.id()));
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得選單項目' }),
    });
  }

  private loadItem(pkid: number): void {
    this.service.get(pkid).subscribe({
      next: (item) =>
        this.form.patchValue({
          parentId: item.parentId,
          labelEn: item.labelEn,
          labelZh: item.labelZh,
          route: item.route ?? '',
          icon: item.icon ?? '',
          sortOrder: item.sortOrder,
          isActive: item.isActive,
        }),
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
    });
  }

  isInvalid(name: 'labelEn' | 'labelZh' | 'route' | 'sortOrder'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: MenuItemRequest = {
      pkid: this.isEdit ? Number(this.id()) : 0,
      parentId: v.parentId,
      labelEn: v.labelEn.trim(),
      labelZh: v.labelZh.trim(),
      // A group carries no route; the server rejects one, so it is dropped here.
      route: v.parentId === null || !v.route.trim() ? null : v.route.trim(),
      icon: v.icon.trim() || null,
      sortOrder: v.sortOrder,
      isActive: v.isActive,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: () => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.labelEn });
        this.router.navigate(['/menu-items']).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = err.status === 400 || err.status === 409 ? (err.error?.message ?? '資料有誤') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }

  cancel(): void {
    this.router.navigate(['/menu-items']).catch((err: unknown) => console.error(err));
  }
}
