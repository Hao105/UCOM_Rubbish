import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../../core/auth/auth.service';
import { passwordPolicyError } from '../../../core/auth/password-policy';

const FALLBACK_REJECTED = '新密碼不符合規則，或目前密碼不正確 (The new password is not allowed, or the current password is incorrect.)';

/**
 * The only page for a user who signed in with the default password. Shown without the sidebar.
 * The API decides the rules (default and current password); the client checks the policy and the match first.
 */
@Component({
  selector: 'app-change-password',
  imports: [FormsModule, ButtonModule, InputTextModule],
  templateUrl: './change-password.html',
  styleUrl: './change-password.scss',
})
export class ChangePassword {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  currentPassword = '';
  newPassword = '';
  confirmNewPassword = '';
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    const error = this.validate();
    this.error.set(error);
    if (error) return;

    this.submitting.set(true);
    this.auth.changePassword(this.currentPassword, this.newPassword, this.confirmNewPassword).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: (err: unknown) => {
        this.submitting.set(false);
        const rejected = err instanceof HttpErrorResponse && err.status === 400;
        const serverMessage = rejected ? (err.error as { message?: unknown } | null)?.message : undefined;
        this.error.set(typeof serverMessage === 'string' ? serverMessage : rejected ? FALLBACK_REJECTED : '變更失敗，請稍後再試');
      },
    });
  }

  /** Signs out without changing the password, for a user who does not want to continue. */
  logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/login');
  }

  /** Same order as the API for what the client can check. The default-password rule is checked by the API only. */
  private validate(): string | null {
    if (!this.currentPassword || !this.newPassword || !this.confirmNewPassword) {
      return '請填寫目前密碼、新密碼與確認新密碼';
    }
    const policy = passwordPolicyError(this.newPassword);
    if (policy) return policy;
    if (this.newPassword !== this.confirmNewPassword) return '新密碼與確認新密碼不相符';
    if (this.newPassword === this.currentPassword) return '新密碼不可與目前密碼相同 (New password must differ from the current password.)';
    return null;
  }
}
