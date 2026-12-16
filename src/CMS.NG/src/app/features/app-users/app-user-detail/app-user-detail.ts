import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AppUser } from '../../../core/models/app-user.model';
import { AppUserService } from '../../../core/services/app-user.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-app-user-detail',
  imports: [DatePipe, RouterLink, ButtonModule, RowAuditBadge],
  templateUrl: './app-user-detail.html',
  styleUrl: './app-user-detail.scss',
})
export class AppUserDetail implements OnInit {
  private readonly service = inject(AppUserService);

  /** Route param `:id` (UserId), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<AppUser | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(this.id()).subscribe({
      next: (item) => this.item.set(item),
      error: () => this.notFound.set(true),
    });
  }
}
