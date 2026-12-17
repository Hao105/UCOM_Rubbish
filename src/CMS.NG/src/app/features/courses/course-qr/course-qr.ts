import { Component, OnChanges, computed, input, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import QRCode from 'qrcode';

/** Public site that the course QR code points to. */
export const COURSE_PUBLIC_BASE_URL = 'https://www.uuu.com.tw';

/** URL encoded in the QR code: {base}/Course/Show/{pkid}/{CourseId}. */
export function coursePublicUrl(pkid: number, courseId: string): string {
  return `${COURSE_PUBLIC_BASE_URL}/Course/Show/${pkid}/${courseId}`;
}

/** QR code for one course. Generated locally in the browser; nothing is sent to a third party. */
@Component({
  selector: 'app-course-qr',
  imports: [ButtonModule],
  templateUrl: './course-qr.html',
  styleUrl: './course-qr.scss',
})
export class CourseQr implements OnChanges {
  readonly pkid = input.required<number>();
  readonly courseId = input.required<string>();

  readonly url = computed(() => coursePublicUrl(this.pkid(), this.courseId()));
  readonly dataUrl = signal<string | null>(null);

  ngOnChanges(): void {
    this.render().catch((err: unknown) => console.error(err));
  }

  private async render(): Promise<void> {
    this.dataUrl.set(await QRCode.toDataURL(this.url(), { width: 180, margin: 1 }));
  }

  /** Saves the generated PNG to disk through a temporary download link. */
  download(): void {
    const src = this.dataUrl();
    if (!src) return;
    const link = document.createElement('a');
    link.href = src;
    link.download = `course-${this.courseId().replace(/[^\w.-]+/g, '_')}-qr.png`;
    link.click();
  }
}
