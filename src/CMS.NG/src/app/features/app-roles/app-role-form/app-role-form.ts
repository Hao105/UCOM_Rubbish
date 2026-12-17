import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { AppRole, AppRoleRequest } from '../../../core/models/app-role.model';
import { AppRoleService } from '../../../core/services/app-role.service';
import { LookupService } from '../../../core/services/lookup.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-app-role-form',
  imports: [ReactiveFormsModule, ButtonModule, InputNumberModule, InputTextModule, MultiSelectModule, RowAuditBadge],
  templateUrl: './app-role-form.html',
  styleUrl: './app-role-form.scss',
})
export class AppRoleForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(AppRoleService);
  private readonly lookups = inject(LookupService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /app-roles/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  readonly userOptions = signal<{ userId: string; label: string }[]>([]);
  protected pkid = 0;

  readonly form = this.fb.nonNullable.group({
    roleId: ['', [Validators.required, Validators.maxLength(200)]],
    roleName: ['', [Validators.required, Validators.maxLength(200)]],
    permissionLevel: [100, Validators.required],
    description: ['', Validators.maxLength(400)],
    userIds: [[] as string[]],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    const role$: Observable<AppRole | null> = this.isEdit
      ? this.service.get(Number(this.id()))
      : of(null);

    forkJoin({ users: this.lookups.appUsers(), role: role$ }).subscribe({
      next: ({ users, role }) => {
        this.userOptions.set(users.map((u) => ({ userId: u.userId, label: `${u.userName} (${u.userId})` })));
        if (role) {
          this.pkid = role.pkid;
          this.form.patchValue({
            roleId: role.roleId,
            roleName: role.roleName,
            permissionLevel: role.permissionLevel,
            description: role.description ?? '',
            userIds: role.users.map((u) => u.userId),
          });
          // RoleId is the table's primary key (referenced by AppUserRole): read-only when editing.
          this.form.controls.roleId.disable();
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
    const request: AppRoleRequest = {
      pkid: this.pkid,
      roleId: v.roleId.trim(),
      roleName: v.roleName.trim(),
      permissionLevel: v.permissionLevel,
      description: v.description.trim() || null,
      userIds: v.userIds,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.roleId });
        const pkid = this.isEdit ? this.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/app-roles', pkid]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const detail = err.status === 409 ? (err.error?.message ?? '角色代碼已存在') : '請稍後再試';
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/app-roles', this.id()] : ['/app-roles']).catch((err: unknown) => console.error(err));
  }
}
