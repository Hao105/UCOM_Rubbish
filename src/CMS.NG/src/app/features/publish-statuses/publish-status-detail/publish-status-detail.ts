import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { PublishStatus } from '../../../core/models/publish-status.model';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-publish-status-detail',
  imports: [RouterLink, ButtonModule, RowAuditBadge],
  templateUrl: './publish-status-detail.html',
  styleUrl: './publish-status-detail.scss',
})
export class PublishStatusDetail implements OnInit {
  private readonly service = inject(PublishStatusService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<PublishStatus | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(Number(this.id())).subscribe({
      next: (item) => this.item.set(item),
      error: () => this.notFound.set(true),
    });
  }
}
