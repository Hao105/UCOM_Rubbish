import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CourseGroupRequest } from '../../../core/models/course-group.model';
import { CourseGroupService } from '../../../core/services/course-group.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-course-group-form',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, RowAuditBadge],
  templateUrl: './course-group-form.html',
  styleUrl: './course-group-form.scss',
})
export class CourseGroupForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CourseGroupService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /course-groups/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  protected pkid = 0;

  readonly form = this.fb.nonNullable.group({
    description: ['', [Validators.required, Validators.maxLength(100)]],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    if (this.isEdit) {
      this.service.get(Number(this.id())).subscribe({
        next: (item) => {
          this.pkid = item.pkid;
          this.form.patchValue({ description: item.description });
        },
        error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
      });
    }
  }

  isInvalid(): boolean {
    const c = this.form.controls.description;
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const request: CourseGroupRequest = {
      pkid: this.pkid,
      description: this.form.getRawValue().description.trim(),
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.description });
        const pkid = this.isEdit ? this.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/course-groups', pkid]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: err.status === 400 ? '請檢查欄位' : '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/course-groups', this.id()] : ['/course-groups']).catch((err: unknown) => console.error(err));
  }
}
