import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { PublishStatusRequest } from '../../../core/models/publish-status.model';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-publish-status-form',
  imports: [ReactiveFormsModule, ButtonModule, CheckboxModule, InputNumberModule, InputTextModule, RowAuditBadge],
  templateUrl: './publish-status-form.html',
  styleUrl: './publish-status-form.scss',
})
export class PublishStatusForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PublishStatusService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /publish-statuses/new. */
  readonly id = input<string>();

  readonly saving = signal(false);

  readonly form = this.fb.nonNullable.group({
    pkid: [0, [Validators.required, Validators.min(0), Validators.max(255)]],
    description: ['', [Validators.required, Validators.maxLength(50)]],
    isDraft: [false],
    isPublished: [false],
    isDiscontinued: [false],
  });

  protected get recordPkid(): number | null {
    return this.isEdit ? Number(this.id()) : null;
  }

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    if (this.isEdit) {
      this.service.get(Number(this.id())).subscribe({
        next: (item) => {
          this.form.patchValue(item);
          // pkid identifies the row: read-only when editing.
          this.form.controls.pkid.disable();
        },
        error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
      });
    }
  }

  isInvalid(name: 'pkid' | 'description'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: PublishStatusRequest = {
      pkid: v.pkid,
      description: v.description.trim(),
      isDraft: v.isDraft,
      isPublished: v.isPublished,
      isDiscontinued: v.isDiscontinued,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: () => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.description });
        this.router.navigate(['/publish-statuses', request.pkid]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = err.status === 409 ? (err.error?.message ?? '主代碼已存在') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/publish-statuses', this.id()] : ['/publish-statuses']).catch((err: unknown) => console.error(err));
  }
}
