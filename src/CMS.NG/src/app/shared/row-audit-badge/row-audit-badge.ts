import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { TableModule } from 'primeng/table';
import { RowAuditItem } from '../../core/models/row-audit.model';
import { RowAuditService } from '../../core/services/row-audit.service';

/**
 * Reusable 異動紀錄 History badge for detail and form toolbars.
 * Shows the latest change inline; clicking opens a dialog with the full trail, newest first.
 */
@Component({
  selector: 'app-row-audit-badge',
  imports: [DatePipe, ButtonModule, DialogModule, TableModule],
  templateUrl: './row-audit-badge.html',
  styleUrl: './row-audit-badge.scss',
})
export class RowAuditBadge {
  private readonly service = inject(RowAuditService);

  /** Business table name, e.g. "Course". */
  readonly tableName = input.required<string>();
  /** The record's pkid. null / undefined / 0 means an unsaved record: no request is made. */
  readonly pkid = input<number | null | undefined>(null);

  readonly history = signal<RowAuditItem[]>([]);
  readonly loaded = signal(false);
  readonly dialogOpen = signal(false);
  readonly latest = computed(() => this.history()[0] ?? null);

  constructor() {
    effect((onCleanup) => {
      const table = this.tableName();
      const pkid = this.pkid();
      if (!pkid) {
        this.history.set([]);
        this.loaded.set(true);
        return;
      }
      this.loaded.set(false);
      const sub = this.service.history(table, pkid).subscribe({
        next: (rows) => {
          this.history.set(rows);
          this.loaded.set(true);
        },
        error: () => {
          this.history.set([]);
          this.loaded.set(true);
        },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
}
