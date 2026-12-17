import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { PartnerRequest } from '../../../core/models/partner.model';
import { PartnerService } from '../../../core/services/partner.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-partner-form',
  imports: [ReactiveFormsModule, ButtonModule, InputNumberModule, InputTextModule, RowAuditBadge],
  templateUrl: './partner-form.html',
  styleUrl: './partner-form.scss',
})
export class PartnerForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PartnerService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /partners/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  protected pkid = 0;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    appKey: ['', [Validators.required, Validators.maxLength(10)]],
    nameOnPartnerMenu: ['', [Validators.required, Validators.maxLength(200)]],
    nameOnCourseDetailPage: ['', [Validators.required, Validators.maxLength(50)]],
    displayOrder: [0, Validators.required],
    imageFilename: ['', Validators.maxLength(50)],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    if (this.isEdit) {
      this.service.get(Number(this.id())).subscribe({
        next: (p) => {
          this.pkid = p.pkid;
          this.form.patchValue({ ...p, imageFilename: p.imageFilename ?? '' });
        },
        error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
      });
    }
  }

  isInvalid(name: keyof typeof this.form.controls): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: PartnerRequest = {
      pkid: this.pkid,
      name: v.name.trim(),
      appKey: v.appKey.trim(),
      nameOnPartnerMenu: v.nameOnPartnerMenu.trim(),
      nameOnCourseDetailPage: v.nameOnCourseDetailPage.trim(),
      displayOrder: v.displayOrder,
      imageFilename: v.imageFilename.trim() || null,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.name });
        const pkid = this.isEdit ? this.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/partners', pkid]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: err.status === 400 ? '請檢查欄位' : '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/partners', this.id()] : ['/partners']).catch((err: unknown) => console.error(err));
  }
}
