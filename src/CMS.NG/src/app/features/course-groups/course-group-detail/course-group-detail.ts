import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CourseGroup } from '../../../core/models/course-group.model';
import { CourseGroupService } from '../../../core/services/course-group.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-course-group-detail',
  imports: [RouterLink, ButtonModule, RowAuditBadge],
  templateUrl: './course-group-detail.html',
  styleUrl: './course-group-detail.scss',
})
export class CourseGroupDetail implements OnInit {
  private readonly service = inject(CourseGroupService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<CourseGroup | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(Number(this.id())).subscribe({
      next: (item) => this.item.set(item),
      error: () => this.notFound.set(true),
    });
  }
}
