import { Component, OnInit, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CourseQr } from '../course-qr/course-qr';
import { Course } from '../../../core/models/course.model';
import { LookupItem } from '../../../core/models/lookup.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-course-detail',
  imports: [DecimalPipe, RouterLink, ButtonModule, CourseQr, RowAuditBadge],
  templateUrl: './course-detail.html',
  styleUrl: './course-detail.scss',
})
export class CourseDetail implements OnInit {
  private readonly service = inject(CourseService);
  private readonly lookups = inject(LookupService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<Course | null>(null);
  readonly jobCategoryLabels = signal<string[]>([]);
  readonly notFound = signal(false);

  ngOnInit(): void {
    const pkid = Number(this.id());
    forkJoin({ course: this.service.get(pkid), jobCategories: this.lookups.jobCategories() }).subscribe({
      next: ({ course, jobCategories }) => {
        this.item.set(course);
        this.jobCategoryLabels.set(labelsOf(course.jobCategoryPkids, jobCategories));
      },
      error: () => this.notFound.set(true),
    });
  }
}

function labelsOf(pkids: number[], options: LookupItem[]): string[] {
  return pkids.map((p) => options.find((o) => o.pkid === p)?.label ?? `#${p}`);
}
