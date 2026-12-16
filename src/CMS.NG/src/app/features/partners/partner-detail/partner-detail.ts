import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { Partner } from '../../../core/models/partner.model';
import { PartnerService } from '../../../core/services/partner.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-partner-detail',
  imports: [RouterLink, ButtonModule, RowAuditBadge],
  templateUrl: './partner-detail.html',
  styleUrl: './partner-detail.scss',
})
export class PartnerDetail implements OnInit {
  private readonly service = inject(PartnerService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<Partner | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(Number(this.id())).subscribe({
      next: (item) => this.item.set(item),
      error: () => this.notFound.set(true),
    });
  }
}
