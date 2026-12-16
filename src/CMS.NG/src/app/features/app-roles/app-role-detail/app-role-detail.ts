import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ChipModule } from 'primeng/chip';
import { AppRole } from '../../../core/models/app-role.model';
import { AppRoleService } from '../../../core/services/app-role.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-app-role-detail',
  imports: [RouterLink, ButtonModule, ChipModule, RowAuditBadge],
  templateUrl: './app-role-detail.html',
  styleUrl: './app-role-detail.scss',
})
export class AppRoleDetail implements OnInit {
  private readonly service = inject(AppRoleService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly role = signal<AppRole | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(Number(this.id())).subscribe({
      next: (r) => this.role.set(r),
      error: () => this.notFound.set(true),
    });
  }
}
