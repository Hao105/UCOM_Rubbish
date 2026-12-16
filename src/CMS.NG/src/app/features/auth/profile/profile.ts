import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../../core/auth/auth.service';
import { passwordPolicyError } from '../../../core/auth/password-policy';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, ButtonModule, InputTextModule],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile {
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);

  /** UserId and roles are shown read-only; only UserName can be edited. */
  readonly profile = this.auth.profile;
  readonly roles = this.auth.roles;

  userName = this.auth.profile()?.userName ?? '';
  readonly saving = signal(false);
  readonly error = signal<string | null>(null);

  currentPassword = '';
  newPassword = '';
  confirmNewPassword = '';
  readonly changingPassword = signal(false);
  readonly passwordError = signal<string | null>(null);

  save(): void {
    const userName = this.userName.trim();
    if (!userName) {
      this.error.set('UserName 為必填');
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.auth.updateProfile(userName).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.userName = saved.userName;
        this.messages.add({ severity: 'success', summary: '已儲存', detail: '顯示名稱已更新' });
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const invalid = err instanceof HttpErrorResponse && err.status === 400;
        this.error.set(invalid ? 'UserName 為必填' : '儲存失敗，請稍後再試');
      },
    });
  }

  changePassword(): void {
    const error = this.validatePasswordForm();
    this.passwordError.set(error);
    if (error) return;

    this.changingPassword.set(true);
    this.auth.changePassword(this.currentPassword, this.newPassword, this.confirmNewPassword).subscribe({
      next: () => {
        this.changingPassword.set(false);
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmNewPassword = '';
        this.messages.add({ severity: 'success', summary: '已變更', detail: '密碼已更新' });
      },
      error: (err: unknown) => {
        this.changingPassword.set(false);
        const rejected = err instanceof HttpErrorResponse && err.status === 400;
        this.passwordError.set(
          rejected
            ? '目前密碼不正確，或新密碼不符合規則 (Current password is incorrect, or the new password is invalid.)'
            : '變更失敗，請稍後再試',
        );
      },
    });
  }

  /** Client-side checks in the same order as the API. Returns the message to show, or null. */
  private validatePasswordForm(): string | null {
    if (!this.currentPassword || !this.newPassword || !this.confirmNewPassword) {
      return '請填寫目前密碼、新密碼與確認新密碼';
    }
    const policy = passwordPolicyError(this.newPassword);
    if (policy) return policy;
    if (this.newPassword !== this.confirmNewPassword) return '新密碼與確認新密碼不相符';
    return null;
  }
}
