import { Component, OnInit, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { HotCourse } from '../../../core/models/hot-course.model';
import { HotCourseService } from '../../../core/services/hot-course.service';

@Component({
  selector: 'app-hot-course-detail',
  imports: [RouterLink, ButtonModule, TagModule],
  templateUrl: './hot-course-detail.html',
  styleUrl: './hot-course-detail.scss',
})
export class HotCourseDetail implements OnInit {
  private readonly service = inject(HotCourseService);

  /** Route param `:id` (pkid), bound via withComponentInputBinding. */
  readonly id = input.required<string>();

  readonly item = signal<HotCourse | null>(null);
  readonly notFound = signal(false);

  ngOnInit(): void {
    this.service.get(Number(this.id())).subscribe({
      next: (r) => this.item.set(r),
      error: () => this.notFound.set(true),
    });
  }
}
