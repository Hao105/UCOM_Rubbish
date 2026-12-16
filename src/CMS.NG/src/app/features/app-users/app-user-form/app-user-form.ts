import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { AppUserRequest } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';

@Component({
  selector: 'app-app-user-form',
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, CheckboxModule, InputTextModule],
  templateUrl: './app-user-form.html',
  styleUrl: './app-user-form.scss',
})
export class AppUserForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AppUserService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (UserId); absent on /app-users/new. */
  readonly id = input<string>();

  readonly saving = signal(false);

  /** No password control exists: the initial password is the server's default, and resets use their own endpoint. */
  readonly form = this.fb.nonNullable.group({
    userId: ['', [Validators.required, Validators.maxLength(200)]],
    userName: ['', [Validators.required, Validators.maxLength(200)]],
    isActive: [true],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    if (this.isEdit) {
      this.form.controls.userId.disable(); // primary key: not editable
      this.service.get(this.id()!).subscribe({
        next: (u) => this.form.patchValue({ userId: u.userId, userName: u.userName, isActive: u.isActive }),
        error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
      });
    }
  }

  isInvalid(name: 'userId' | 'userName'): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: AppUserRequest = {
      userId: v.userId.trim(),
      userName: v.userName.trim(),
      isActive: v.isActive,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: () => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.userId });
        this.router.navigate(['/app-users', request.userId]);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const apiMessage = (err.error as { message?: string } | null)?.message;
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: apiMessage ?? '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/app-users', this.id()] : ['/app-users']);
  }
}
