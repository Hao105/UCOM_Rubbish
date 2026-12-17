import { Component, OnInit, inject, input, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CourseLookup, HotCourse, HotCourseRequest } from '../../../core/models/hot-course.model';
import { HotCourseService } from '../../../core/services/hot-course.service';
import { LookupService } from '../../../core/services/lookup.service';

type FieldName = 'displayOrder' | 'coursePkid';

@Component({
  selector: 'app-hot-course-form',
  imports: [ReactiveFormsModule, ButtonModule, InputNumberModule, InputTextModule, SelectModule, ToggleSwitchModule],
  templateUrl: './hot-course-form.html',
  styleUrl: './hot-course-form.scss',
})
export class HotCourseForm implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(HotCourseService);
  private readonly lookups = inject(LookupService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);

  /** Route param `:id` (pkid); absent on /hot-courses/new. */
  readonly id = input<string>();
  /** Query param `?coursePkid=` on /hot-courses/new: preselects the course. */
  readonly coursePkid = input<string>();

  readonly saving = signal(false);
  readonly courses = signal<CourseLookup[]>([]);
  /** Shown read-only on edit; IDENTITY on create. */
  readonly pkid = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    displayOrder: [null as number | null, [Validators.required, Validators.min(0)]],
    coursePkid: [null as number | null, [Validators.required, Validators.min(1)]],
    enable: [true],
  });

  get isEdit(): boolean {
    return !!this.id();
  }

  ngOnInit(): void {
    const item$: Observable<HotCourse | null> = this.isEdit ? this.service.get(Number(this.id())) : of(null);

    forkJoin({ courses: this.lookups.courses(), item: item$ }).subscribe({
      next: ({ courses, item }) => {
        this.courses.set(courses);
        if (item) {
          this.pkid.set(item.pkid);
          this.form.patchValue({ displayOrder: item.displayOrder, coursePkid: item.coursePkid, enable: item.enable });
        } else {
          const preset = Number(this.coursePkid());
          if (preset > 0) this.form.patchValue({ coursePkid: preset });
        }
      },
      error: () => this.messages.add({ severity: 'error', summary: '載入失敗', detail: '無法取得資料' }),
    });
  }

  isInvalid(name: FieldName): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || c.dirty);
  }

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: HotCourseRequest = {
      pkid: this.pkid() ?? 0,
      displayOrder: v.displayOrder!,
      coursePkid: v.coursePkid!,
      enable: v.enable,
    };

    this.saving.set(true);
    const op$: Observable<unknown> = this.isEdit ? this.service.update(request) : this.service.create(request);
    op$.subscribe({
      next: (res) => {
        this.saving.set(false);
        this.messages.add({ severity: 'success', summary: '已儲存', detail: this.courseLabel(request.coursePkid) });
        const pkid = this.isEdit ? request.pkid : (res as { pkid: number }).pkid;
        this.router.navigate(['/hot-courses', pkid]).catch((err: unknown) => console.error(err));
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.messages.add({ severity: 'error', summary: '儲存失敗', detail: err.error?.message ?? '請稍後再試' });
      },
    });
  }

  cancel(): void {
    this.router.navigate(this.isEdit ? ['/hot-courses', this.id()] : ['/hot-courses']).catch((err: unknown) => console.error(err));
  }

  private courseLabel(pkid: number): string {
    return this.courses().find((c) => c.pkid === pkid)?.label ?? `課程 ${pkid}`;
  }
}
