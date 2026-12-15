import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { AppUser, AppUserRequest } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';
import { LookupService } from '../../../core/services/lookup.service';

@Component({
  selector: 'app-app-user-form',
  imports: [ReactiveFormsModule, ButtonModule, InputTextModule, MultiSelectModule, ToggleSwitchModule],
  templateUrl: './app-user-form.html',
  styleUrl: './app-user-form.scss',
})
export class AppUserForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AppUserService);
  private readonly lookups = inject(LookupService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /app-users/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  readonly roleOptions = signal<{ roleId: string; label: string }[]>([]);
  private pkid = 0;

  readonly form = this.fb.nonNullable.group({
    userId: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    userName: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(200)]],
    isActive: [true],
    roleIds: [[] as string[]],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    const user$: Observable<AppUser | null> = this.isEdit ? this.service.get(Number(this.id())) : of(null);

    forkJoin({ roles: this.lookups.appRoles(), user: user$ }).subscribe({
      next: ({ roles, user }) => {
        this.roleOptions.set(roles.map((r) => ({ roleId: r.roleId, label: `${r.roleName} (${r.roleId})` })));
        if (user) {
          this.pkid = user.pkid;
          this.form.patchValue({
            userId: user.userId,
            userName: user.userName,
            isActive: user.isActive,
            roleIds: user.roles.map((r) => r.roleId),
          });
          // UserId is the table's primary key (referenced by AppUserRole): read-only when editing.
          this.form.controls.userId.disable();
        }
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
    const request: AppUserRequest = {
      pkid: this.pkid,
      userId: v.userId.trim(),
      userName: v.userName.trim(),
      isActive: v.isActive,
      roleIds: v.roleIds,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.userId });
        const pkid = this.isEdit ? this.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/app-users', pkid]);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        // 409 (duplicate UserId) and 500 (default password not configured) both carry a message.
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: err.error?.message ?? '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/app-users', this.id()] : ['/app-users']);
  }
}
