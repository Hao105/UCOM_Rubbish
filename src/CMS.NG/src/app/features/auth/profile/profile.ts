import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '../../../core/auth/auth.service';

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
}
