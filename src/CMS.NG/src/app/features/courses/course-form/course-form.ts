import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CertificationLookup, Course, CourseRequest, JobCategoryLookup } from '../../../core/models/course.model';
import { CourseGroupLookup } from '../../../core/models/course-group.model';
import { PartnerLookup } from '../../../core/models/partner.model';
import { PublishStatusLookup } from '../../../core/models/publish-status.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { addYears, parseIso, toIso } from '../../../core/utils/date.util';

@Component({
  selector: 'app-course-form',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DatePickerModule,
    InputNumberModule,
    InputTextModule,
    MultiSelectModule,
    SelectModule,
    TextareaModule,
    ToggleSwitchModule,
  ],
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
  /** Shown read-only on edit; IDENTITY on create. */
  readonly pkid = signal<number | null>(null);

  readonly partners = signal<PartnerLookup[]>([]);
  readonly courseGroups = signal<CourseGroupLookup[]>([]);
  readonly publishStatuses = signal<PublishStatusLookup[]>([]);
  readonly certifications = signal<CertificationLookup[]>([]);
  readonly jobCategories = signal<JobCategoryLookup[]>([]);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    officialTitle: ['', Validators.maxLength(300)],
    courseId: ['', [Validators.required, Validators.maxLength(50)]],
    prodCourseId: ['', [Validators.required, Validators.maxLength(50)]],
    friendlyUrl: ['', [Validators.required, Validators.maxLength(100)]],
    displayOrder: [0 as number | null, [Validators.required]],
    partnerPkid: [null as number | null, [Validators.required]],
    courseGroupPkid: [null as number | null],
    publishStatusPkid: [null as number | null, [Validators.required]],
    scheduleOn: [null as Date | null, [Validators.required]],
    scheduleOff: [null as Date | null, [Validators.required]],
    hour: [null as number | null, [Validators.required, Validators.min(0)]],
    listPrice: [null as number | null, [Validators.required, Validators.min(0)]],
    learningCredit: [null as number | null, [Validators.required, Validators.min(0)]],
    canRepeat: [true],
    material: ['', Validators.maxLength(500)],
    objective: ['', Validators.maxLength(4000)],
    target: ['', Validators.maxLength(500)],
    prerequisites: ['', Validators.maxLength(4000)],
    outline: [''],
    towardCertOrExam: [''],
    note: ['', Validators.maxLength(4000)],
    otherInfo: ['', Validators.maxLength(4000)],
    certificationPkids: [[] as number[]],
    jobCategoryPkids: [[] as number[]],
  });

  constructor() {
    // ScheduleOff defaults to ScheduleOn + 10 years. emitEvent:false avoids a subscription loop.
    this.form.controls.scheduleOn.valueChanges.subscribe((v) => {
      if (v instanceof Date) {
        this.form.controls.scheduleOff.setValue(addYears(v, 10), { emitEvent: false });
      }
    });
  }

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    const course$: Observable<Course | null> = this.isEdit
      ? this.service.get(Number(this.id()))
      : of(null);

    forkJoin({
      partners: this.lookups.partners(),
      courseGroups: this.lookups.courseGroups(),
      publishStatuses: this.lookups.publishStatuses(),
      certifications: this.lookups.certifications(),
      jobCategories: this.lookups.jobCategories(),
      course: course$,
    }).subscribe({
      next: ({ partners, courseGroups, publishStatuses, certifications, jobCategories, course }) => {
        this.partners.set(partners);
        this.courseGroups.set(courseGroups);
        this.publishStatuses.set(publishStatuses);
        this.certifications.set(certifications);
        this.jobCategories.set(jobCategories);
        if (course) this.patchFrom(course);
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
    });
  }

  private patchFrom(c: Course): void {
    this.pkid.set(c.pkid);
    // scheduleOn is patched before scheduleOff so the loaded scheduleOff wins over the +10-year default.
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
      scheduleOn: parseIso(c.scheduleOn),
      scheduleOff: parseIso(c.scheduleOff),
      hour: c.hour,
      listPrice: c.listPrice,
      learningCredit: c.learningCredit,
      canRepeat: c.canRepeat,
      material: c.material ?? '',
      objective: c.objective ?? '',
      target: c.target ?? '',
      prerequisites: c.prerequisites ?? '',
      outline: c.outline ?? '',
      towardCertOrExam: c.towardCertOrExam ?? '',
      note: c.note ?? '',
      otherInfo: c.otherInfo ?? '',
      certificationPkids: c.certificationPkids,
      jobCategoryPkids: c.jobCategoryPkids,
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
    const request: CourseRequest = {
      pkid: this.pkid() ?? 0,
      title: v.title.trim(),
      officialTitle: orNull(v.officialTitle),
      courseId: v.courseId.trim(),
      prodCourseId: v.prodCourseId.trim(),
      friendlyUrl: v.friendlyUrl.trim(),
      displayOrder: v.displayOrder!,
      partnerPkid: v.partnerPkid!,
      courseGroupPkid: v.courseGroupPkid,
      publishStatusPkid: v.publishStatusPkid!,
      scheduleOn: toIso(v.scheduleOn!),
      scheduleOff: toIso(v.scheduleOff!),
      hour: v.hour!,
      listPrice: v.listPrice!,
      learningCredit: v.learningCredit!,
      canRepeat: v.canRepeat,
      material: orNull(v.material),
      objective: orNull(v.objective),
      target: orNull(v.target),
      prerequisites: orNull(v.prerequisites),
      outline: orNull(v.outline),
      towardCertOrExam: orNull(v.towardCertOrExam),
      note: orNull(v.note),
      otherInfo: orNull(v.otherInfo),
      certificationPkids: v.certificationPkids,
      jobCategoryPkids: v.jobCategoryPkids,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: request.courseId });
        const pkid = this.isEdit ? request.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/courses', pkid]);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: err.error?.message ?? '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/courses', this.id()] : ['/courses']);
  }
}

function orNull(s: string): string | null {
  return s.trim() || null;
}
