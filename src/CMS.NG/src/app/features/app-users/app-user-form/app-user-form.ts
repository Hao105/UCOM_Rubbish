import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../../core/auth/auth.service';
import { AppUserRequest } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-app-user-form',
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, CheckboxModule, ConfirmDialogModule, InputTextModule, RowAuditBadge],
  providers: [ConfirmationService],
  templateUrl: './app-user-form.html',
  styleUrl: './app-user-form.scss',
})
export class AppUserForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AppUserService);
  private readonly auth = inject(AuthService);
  private readonly confirm = inject(ConfirmationService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (UserId); absent on /app-users/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  readonly resetting = signal(false);
  /** Table pkid of the loaded user (for the audit badge). 0 on /app-users/new. */
  protected pkid = 0;

  /** Reset is an Admin action. The server enforces it too; this only hides the button. */
  readonly isAdmin = computed(() => this.auth.roles().includes('Admin'));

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
        next: (u) => {
          this.pkid = u.pkid;
          this.form.patchValue({ userId: u.userId, userName: u.userName, isActive: u.isActive });
        },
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
        this.router.navigate(['/app-users', request.userId]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const apiMessage = (err.error as { message?: string } | null)?.message;
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: apiMessage ?? '請稍後再試' });
      },
    });
  }

  /** Asks for confirmation before the reset; the dialog's accept calls performReset(). */
  confirmReset(): void {
    const userId = this.id()!;
    this.confirm.confirm({
      header: '重設為預設密碼',
      message: `確定要將使用者「${escapeHtml(userId)}」的密碼重設為系統預設密碼？該使用者之後須以預設密碼登入。`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: '重設',
      rejectLabel: '取消',
      acceptButtonStyleClass: 'p-button-warn',
      rejectButtonStyleClass: 'p-button-secondary p-button-text',
      accept: () => this.performReset(userId),
    });
  }

  /** Sends only the UserId. The password, default or otherwise, is never sent or shown. */
  performReset(userId: string): void {
    this.resetting.set(true);
    this.auth.resetPassword(userId).subscribe({
      next: () => {
        this.resetting.set(false);
        this.messages.add({ severity: 'success', summary: '已重設', detail: `${userId} 已還原為預設密碼` });
      },
      error: (err: HttpErrorResponse) => {
        this.resetting.set(false);
        this.messages.add({
          severity: 'error',
          summary: '重設失敗',
          detail: err.status === 403 ? '只有管理員可以重設密碼' : '請稍後再試',
        });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/app-users', this.id()] : ['/app-users']).catch((err: unknown) => console.error(err));
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
