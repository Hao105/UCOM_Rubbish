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

@Component({
  selector: 'app-partner-form',
  imports: [ReactiveFormsModule, ButtonModule, InputNumberModule, InputTextModule],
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
  /** Shown read-only on edit; IDENTITY on create. */
  readonly pkid = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    appKey: ['', [Validators.required, Validators.maxLength(10)]],
    nameOnPartnerMenu: ['', [Validators.required, Validators.maxLength(200)]],
    nameOnCourseDetailPage: ['', [Validators.required, Validators.maxLength(50)]],
    displayOrder: [0 as number | null, [Validators.required, Validators.min(0)]],
    imageFilename: ['', Validators.maxLength(50)],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    if (!this.isEdit) return;

    this.service.get(Number(this.id())).subscribe({
      next: (item) => {
        this.pkid.set(item.pkid);
        this.form.patchValue({
          name: item.name,
          appKey: item.appKey,
          nameOnPartnerMenu: item.nameOnPartnerMenu,
          nameOnCourseDetailPage: item.nameOnCourseDetailPage,
          displayOrder: item.displayOrder,
          imageFilename: item.imageFilename ?? '',
        });
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
    });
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
      pkid: this.pkid() ?? 0,
      name: v.name.trim(),
      appKey: v.appKey.trim(),
      nameOnPartnerMenu: v.nameOnPartnerMenu.trim(),
      nameOnCourseDetailPage: v.nameOnCourseDetailPage.trim(),
      displayOrder: v.displayOrder ?? 0,
      imageFilename: v.imageFilename.trim() || null,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.name });
        const pkid = this.isEdit ? request.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/partners', pkid]);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = err.status === 409 ? (err.error?.message ?? '資料衝突') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/partners', this.id()] : ['/partners']);
  }
}
