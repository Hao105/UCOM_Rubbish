import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CHANGE_PASSWORD_PATH } from '../../../core/auth/auth.guard';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-login',
  imports: [FormsModule, ButtonModule, InputTextModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  userId = '';
  password = '';
  readonly submitting = signal(false);
  readonly error = signal<string | null>(null);

  submit(): void {
    const userId = this.userId.trim();
    if (!userId || !this.password) {
      this.error.set('請輸入帳號與密碼');
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    this.auth.login(userId, this.password).subscribe({
      next: () => {
        if (this.auth.passwordChangePending()) {
          this.router.navigateByUrl(CHANGE_PASSWORD_PATH);
          return;
        }
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        // Only in-app paths; never an external URL.
        this.router.navigateByUrl(returnUrl?.startsWith('/') && !returnUrl.startsWith('/login') ? returnUrl : '/').catch((err: unknown) => console.error(err));
      },
      error: (err: unknown) => {
        this.submitting.set(false);
        const unauthorized = err instanceof HttpErrorResponse && err.status === 401;
        this.error.set(unauthorized ? '帳號或密碼不正確' : '登入失敗，請稍後再試');
      },
    });
  }
}
