import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, forkJoin } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { Course, CourseRequest } from '../../../core/models/course.model';
import { LookupItem } from '../../../core/models/lookup.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { toDate, toIso } from '../../../core/utils/date-only';
import { RowAuditBadge } from '../../../shared/row-audit-badge/row-audit-badge';

@Component({
  selector: 'app-course-form',
  imports: [ReactiveFormsModule, RouterLink, ButtonModule, CheckboxModule, DatePickerModule, InputNumberModule,
    InputTextModule, MultiSelectModule, SelectModule, TextareaModule, RowAuditBadge],
  templateUrl: './course-form.html',
  styleUrl: './course-form.scss',
})
export class CourseForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(CourseService);
  private readonly lookups = inject(LookupService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /courses/new. */
  readonly id = input<string>();

  readonly saving = signal(false);
  readonly loaded = signal(false);

  partners: LookupItem[] = [];
  courseGroups: LookupItem[] = [];
  publishStatuses: LookupItem[] = [];
  jobCategories: LookupItem[] = [];

  protected pkid = 0;

  readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    officialTitle: ['', [Validators.maxLength(300)]],
    courseId: ['', [Validators.required, Validators.maxLength(50)]],
    prodCourseId: ['', [Validators.required, Validators.maxLength(50)]],
    friendlyUrl: ['', [Validators.required, Validators.maxLength(100)]],
    displayOrder: [0 as number | null, [Validators.required]],
    partnerPkid: [null as number | null, [Validators.required]],
    courseGroupPkid: [null as number | null],
    publishStatusPkid: [null as number | null, [Validators.required]],
    scheduleOn: [null as Date | null, [Validators.required]],
    scheduleOff: [null as Date | null, [Validators.required]],
    hour: [0 as number | null, [Validators.required, Validators.min(0)]],
    listPrice: [0 as number | null, [Validators.required, Validators.min(0)]],
    learningCredit: [0 as number | null, [Validators.required, Validators.min(0)]],
    material: ['', [Validators.maxLength(500)]],
    objective: ['', [Validators.maxLength(4000)]],
    target: ['', [Validators.maxLength(500)]],
    prerequisites: ['', [Validators.maxLength(4000)]],
    outline: [''],
    towardCertOrExam: [''],
    note: ['', [Validators.maxLength(4000)]],
    otherInfo: ['', [Validators.maxLength(4000)]],
    canRepeat: [false],
    jobCategoryPkids: [[] as number[]],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    const lookups$ = forkJoin({
      partners: this.lookups.partners(),
      courseGroups: this.lookups.courseGroups(),
      publishStatuses: this.lookups.publishStatuses(),
      jobCategories: this.lookups.jobCategories(),
    });

    if (!this.isEdit) {
      lookups$.subscribe((l) => this.setLookups(l));
      return;
    }

    forkJoin({ lookups: lookups$, course: this.service.get(Number(this.id())) }).subscribe({
      next: ({ lookups, course }) => {
        this.setLookups(lookups);
        this.patch(course);
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
    });
  }

  isInvalid(name: string): boolean {
    const c = this.form.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: CourseRequest = {
      pkid: this.pkid,
      title: v.title!.trim(),
      officialTitle: blankToNull(v.officialTitle),
      courseId: v.courseId!.trim(),
      prodCourseId: v.prodCourseId!.trim(),
      friendlyUrl: v.friendlyUrl!.trim(),
      displayOrder: v.displayOrder ?? 0,
      partnerPkid: v.partnerPkid!,
      courseGroupPkid: v.courseGroupPkid ?? null,
      publishStatusPkid: v.publishStatusPkid!,
      scheduleOn: toIso(v.scheduleOn)!,
      scheduleOff: toIso(v.scheduleOff)!,
      hour: v.hour ?? 0,
      listPrice: v.listPrice ?? 0,
      learningCredit: v.learningCredit ?? 0,
      material: blankToNull(v.material),
      objective: blankToNull(v.objective),
      target: blankToNull(v.target),
      prerequisites: blankToNull(v.prerequisites),
      outline: blankToNull(v.outline),
      towardCertOrExam: blankToNull(v.towardCertOrExam),
      note: blankToNull(v.note),
      otherInfo: blankToNull(v.otherInfo),
      canRepeat: !!v.canRepeat,
      jobCategoryPkids: v.jobCategoryPkids ?? [],
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.title });
        const pkid = this.isEdit ? this.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/courses', pkid]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        const apiMessage = (err.error as { message?: string } | null)?.message;
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: apiMessage ?? '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/courses', this.id()] : ['/courses']).catch((err: unknown) => console.error(err));
  }

  private setLookups(l: { partners: LookupItem[]; courseGroups: LookupItem[]; publishStatuses: LookupItem[]; jobCategories: LookupItem[] }): void {
    this.partners = l.partners;
    this.courseGroups = l.courseGroups;
    this.publishStatuses = l.publishStatuses;
    this.jobCategories = l.jobCategories;
    this.loaded.set(true);
  }

  private patch(c: Course): void {
    this.pkid = c.pkid;
    this.form.patchValue({
      title: c.title,
      officialTitle: c.officialTitle ?? '',
      courseId: c.courseId,
      prodCourseId: c.prodCourseId,
      friendlyUrl: c.friendlyUrl,
      displayOrder: c.displayOrder,
      partnerPkid: c.partnerPkid,
      courseGroupPkid: c.courseGroupPkid,
      publishStatusPkid: c.publishStatusPkid,
      scheduleOn: toDate(c.scheduleOn),
      scheduleOff: toDate(c.scheduleOff),
      hour: c.hour,
      listPrice: c.listPrice,
      learningCredit: c.learningCredit,
      material: c.material ?? '',
      objective: c.objective ?? '',
      target: c.target ?? '',
      prerequisites: c.prerequisites ?? '',
      outline: c.outline ?? '',
      towardCertOrExam: c.towardCertOrExam ?? '',
      note: c.note ?? '',
      otherInfo: c.otherInfo ?? '',
      canRepeat: c.canRepeat,
      jobCategoryPkids: c.jobCategoryPkids,
    });
  }
}

function blankToNull(s: string | null | undefined): string | null {
  const t = s?.trim();
  return t ? t : null;
}
