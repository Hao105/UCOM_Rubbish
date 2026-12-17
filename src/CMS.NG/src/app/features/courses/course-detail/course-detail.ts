import { ChangeDetectorRef, Component, OnDestroy, OnInit, inject, input, signal, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CourseQr } from '../course-qr/course-qr';
import { Course } from '../../../core/models/course.model';
import { LookupItem } from '../../../core/models/lookup.model';
import { PublishStatus } from '../../../core/models/publish-status.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { toIso } from '../../../core/utils/date-only';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

/** Whether the publish status query has finished (successfully or not). */
export type PublicityState = 'checking' | 'ready' | 'failed';

/** Local calendar date, yyyy-MM-dd. Compared as text with the API's ISO dates. */
export function todayIso(): string {
  return toIso(new Date()) ?? '';
}

/** Browsers use the document title as the default PDF file name. */
export function pdfTitle(courseId: string, title: string): string {
  return `${courseId} ${title}`;
}

/**
 * Warning shown on screen only, never printed. Public means isPublished and today inside the schedule (inclusive).
 * Returns null when there is nothing to warn about.
 */
export function publicityReminder(
  course: Course | null,
  state: PublicityState,
  status: PublishStatus | null,
  today: string,
): string | null {
  if (!course) return null;
  if (state === 'checking') return '正在確認此課程是否已公開…';
  if (state === 'failed') return '無法確認此課程是否已公開，提供給客戶前請先確認。';
  if (!status) return null;
  if (!status.isPublished) {
    return `此課程目前未公開（狀態：${status.description}）。列印內容請勿提供給客戶。`;
  }
  if (today < course.scheduleOn || today > course.scheduleOff) {
    return `此課程不在上架期間（${course.scheduleOn}～${course.scheduleOff}）。列印內容請勿提供給客戶。`;
  }
  return null;
}

@Component({
  selector: 'app-course-detail',
  imports: [DecimalPipe, RouterLink, ButtonModule, CourseQr, RowAuditBadge],
  templateUrl: './course-detail.html',
  styleUrl: './course-detail.scss',
})
export class CourseDetail implements OnInit, OnDestroy {
  private readonly service = inject(CourseService);
  private readonly lookups = inject(LookupService);
  private readonly publishStatuses = inject(PublishStatusService);
  private readonly cdr = inject(ChangeDetectorRef);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<Course | null>(null);
  readonly jobCategoryLabels = signal<string[]>([]);
  readonly notFound = signal(false);

  readonly publishStatus = signal<PublishStatus | null>(null);
  readonly publicityState = signal<PublicityState>('checking');
  /** Date printed in the footer; refreshed on every print, including Ctrl+P. */
  readonly printDate = signal(todayIso());
  readonly reminder = computed(() =>
    publicityReminder(this.item(), this.publicityState(), this.publishStatus(), todayIso()),
  );

  private pageRule: HTMLStyleElement | null = null;
  private readonly onBeforePrint = () => {
    this.printDate.set(todayIso());
    this.cdr.detectChanges(); // eventCoalescing: without this the footer could print the previous date
  };

  ngOnInit(): void {
    this.addPageRule();
    window.addEventListener('beforeprint', this.onBeforePrint);

    const pkid = Number(this.id());
    forkJoin({ course: this.service.get(pkid), jobCategories: this.lookups.jobCategories() }).subscribe({
      next: ({ course, jobCategories }) => {
        this.item.set(course);
        this.jobCategoryLabels.set(labelsOf(course.jobCategoryPkids, jobCategories));
        this.loadPublishStatus(course.publishStatusPkid);
      },
      error: () => this.notFound.set(true),
    });
  }

  ngOnDestroy(): void {
    window.removeEventListener('beforeprint', this.onBeforePrint);
    this.pageRule?.remove();
    this.pageRule = null;
  }

  /** Opens the browser print dialog. The file name is the course code and title (see pdfTitle). */
  printCourse(): void {
    const course = this.item();
    if (!course || this.publicityState() === 'checking') return;

    const originalTitle = document.title;
    document.title = pdfTitle(course.courseId, course.title);
    window.addEventListener('afterprint', () => (document.title = originalTitle), { once: true });
    window.print();
  }

  protected hasText(value: string | null | undefined): boolean {
    return value !== null && value !== undefined && value.trim() !== '';
  }

  private loadPublishStatus(pkid: number): void {
    this.publicityState.set('checking');
    this.publishStatuses.get(pkid).subscribe({
      next: (status) => {
        this.publishStatus.set(status);
        this.publicityState.set('ready');
      },
      error: () => this.publicityState.set('failed'),
    });
  }

  /**
   * Zero page margin, so the browser cannot print its header and footer (they carry the internal URL).
   * The sheet's own 15mm spacing replaces it. Unnamed on purpose: a named page depends on the layout around it.
   * Removed when the detail page is left, so other pages keep the browser's margins.
   */
  private addPageRule(): void {
    const style = document.createElement('style');
    style.textContent = '@page { size: A4 portrait; margin: 0; }';
    document.head.appendChild(style);
    this.pageRule = style;
  }
}

function labelsOf(pkids: number[], options: LookupItem[]): string[] {
  return pkids.map((p) => options.find((o) => o.pkid === p)?.label ?? `#${p}`);
}
