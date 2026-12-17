import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Subject, of } from 'rxjs';
import { CourseDetail, pdfTitle, publicityReminder, todayIso } from './course-detail';
import { Course } from '../../../core/models/course.model';
import { PublishStatus } from '../../../core/models/publish-status.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';
import { PublishStatusService } from '../../../core/services/publish-status.service';

const COURSE: Course = {
  pkid: 2, title: 'Kubernetes 實戰', officialTitle: '雲端容器編排實務', courseId: 'K8S-01', prodCourseId: 'K8S',
  friendlyUrl: 'k8s', displayOrder: 20, partnerPkid: 2, partnerName: 'Cisco', courseGroupPkid: null,
  courseGroupDescription: '內部群組', publishStatusPkid: 1, publishStatusDescription: 'Published',
  scheduleOn: '2026-03-01', scheduleOff: '2026-06-30', hour: 16, listPrice: 2000, learningCredit: 4,
  material: '講義 PDF', objective: '學會部署', target: null, prerequisites: '   ', outline: '第一章\n第二章',
  towardCertOrExam: null, note: '內部備註 SECRET-NOTE', otherInfo: '其他 SECRET-INFO', canRepeat: true,
  jobCategoryPkids: [2],
};
const PUBLISHED: PublishStatus = { pkid: 1, description: '已上架', isDraft: false, isPublished: true, isDiscontinued: false };
const UNPUBLISHED: PublishStatus = { pkid: 2, description: '草稿', isDraft: true, isPublished: false, isDiscontinued: false };

describe('CourseDetail', () => {
  let fixture: ComponentFixture<CourseDetail>;
  let statusResult: Subject<PublishStatus>;
  let courseService: jasmine.SpyObj<CourseService>;
  let statusService: jasmine.SpyObj<PublishStatusService>;

  function setup(course: Course = COURSE): void {
    courseService = jasmine.createSpyObj<CourseService>('CourseService', ['get']);
    courseService.get.and.returnValue(of(course));
    statusResult = new Subject<PublishStatus>();
    statusService = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['get']);
    statusService.get.and.returnValue(statusResult.asObservable());
    const lookups = jasmine.createSpyObj<LookupService>('LookupService', ['jobCategories']);
    lookups.jobCategories.and.returnValue(of([{ pkid: 2, label: '網路' }]));
    TestBed.configureTestingModule({
      imports: [CourseDetail],
      providers: [
        provideRowAuditStub(),
        provideRouter([]), provideNoopAnimations(),
        { provide: CourseService, useValue: courseService },
        { provide: LookupService, useValue: lookups },
        { provide: PublishStatusService, useValue: statusService },
      ],
    });
    fixture = TestBed.createComponent(CourseDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();
  }

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const sheet = (): HTMLElement => el().querySelector('.print-sheet') as HTMLElement;
  const pageRules = (): HTMLStyleElement[] =>
    Array.from(document.head.querySelectorAll<HTMLStyleElement>('style')).filter((s) => s.textContent?.includes('@page'));
  const printButton = (): HTMLButtonElement =>
    Array.from(el().querySelectorAll('button')).find((b) => b.textContent?.includes('列印')) as HTMLButtonElement;

  beforeEach(() => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 4, 15)); // 2026-05-15: inside COURSE's schedule
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it('loads the course and shows job category labels', () => {
    setup();

    expect(courseService.get).toHaveBeenCalledWith(2);
    expect(el().textContent).toContain('Kubernetes 實戰');
    expect(el().textContent).toContain('網路');
  });

  describe('print button', () => {
    it('is disabled until the publish status query has finished', () => {
      setup();
      expect(printButton().disabled).toBeTrue();

      statusResult.next(PUBLISHED);
      fixture.detectChanges();
      expect(printButton().disabled).toBeFalse();
    });

    it('is enabled after the status query fails, and the warning says to check first', () => {
      setup();
      statusResult.error(new Error('down'));
      fixture.detectChanges();

      expect(printButton().disabled).toBeFalse();
      expect(el().textContent).toContain('無法確認此課程是否已公開');
    });

    it('calls window.print and sets the document title for the PDF file name, restored afterwards', () => {
      setup();
      statusResult.next(PUBLISHED);
      fixture.detectChanges();
      const original = document.title;
      let titleDuringPrint = '';
      spyOn(window, 'print').and.callFake(() => { titleDuringPrint = document.title; });

      printButton().click();

      expect(window.print).toHaveBeenCalled();
      expect(titleDuringPrint).toBe(pdfTitle('K8S-01', 'Kubernetes 實戰'));
      window.dispatchEvent(new Event('afterprint'));
      expect(document.title).toBe(original);
    });
  });

  describe('print sheet', () => {
    beforeEach(() => {
      setup();
      statusResult.next(PUBLISHED);
      fixture.detectChanges();
    });

    it('shows the customer-facing fields', () => {
      const text = sheet().textContent ?? '';
      expect(text).toContain('Kubernetes 實戰');
      expect(text).toContain('雲端容器編排實務');
      expect(text).toContain('K8S-01');
      expect(text).toContain('Cisco');
      expect(text).toContain('NT$ 2,000');
      expect(text).toContain('學會部署');
      expect(text).toContain('是');
    });

    it('never shows internal fields', () => {
      const text = sheet().textContent ?? '';
      expect(text).not.toContain('SECRET-NOTE');
      expect(text).not.toContain('SECRET-INFO');
      expect(text).not.toContain('內部群組');
      expect(text).not.toContain('主代碼');
      expect(text).not.toContain('科目代碼');
      expect(text).not.toContain('上架狀態');
    });

    it('omits empty sections and the official title when it is blank', () => {
      const text = sheet().textContent ?? '';
      expect(text).not.toContain('適合對象');   // target is null
      expect(text).not.toContain('先修條件');   // prerequisites is whitespace only
      expect(text).toContain('課程大綱');
      expect(text).toContain('教材');
    });

    it('stamps the footer with the date the course was loaded, even when printed on a later day', () => {
      expect(sheet().textContent).toContain('資料日期：2026-05-15');

      jasmine.clock().mockDate(new Date(2026, 4, 16, 0, 30));
      window.dispatchEvent(new Event('beforeprint'));
      fixture.detectChanges();

      expect(sheet().textContent).toContain('資料日期：2026-05-15');
      expect(sheet().textContent).not.toContain('2026-05-16');
    });
  });

  describe('QR code in the print sheet', () => {
    const sheetQr = (): Element | null => sheet().querySelector('app-course-qr');

    it('is left out while the status query is pending, and shown once the course is confirmed public', () => {
      setup();
      expect(sheetQr()).toBeNull();

      statusResult.next(PUBLISHED);
      fixture.detectChanges();
      expect(sheetQr()).not.toBeNull();
    });

    it('is left out when the course is not published', () => {
      setup();
      statusResult.next(UNPUBLISHED);
      fixture.detectChanges();
      expect(sheetQr()).toBeNull();
    });

    it('is left out when today is outside the schedule', () => {
      jasmine.clock().mockDate(new Date(2026, 6, 1)); // after 2026-06-30
      setup();
      statusResult.next(PUBLISHED);
      fixture.detectChanges();
      expect(sheetQr()).toBeNull();
    });

    it('is left out when the status query fails', () => {
      setup();
      statusResult.error(new Error('down'));
      fixture.detectChanges();
      expect(sheetQr()).toBeNull();
    });
  });

  describe('reminder', () => {
    it('shows nothing when published and inside the schedule', () => {
      setup();
      statusResult.next(PUBLISHED);
      fixture.detectChanges();
      expect(el().querySelector('.reminder')).toBeNull();
    });

    it('shows a checking message while the status query is pending', () => {
      setup();
      expect(el().querySelector('.reminder')?.textContent).toContain('正在確認');
    });

    it('warns when the course is not published', () => {
      setup();
      statusResult.next(UNPUBLISHED);
      fixture.detectChanges();
      expect(el().querySelector('.reminder')?.textContent).toContain('此課程目前未公開（狀態：草稿）');
    });

    it('warns with the dates when published but today is outside the schedule', () => {
      jasmine.clock().mockDate(new Date(2026, 6, 1)); // after 2026-06-30
      setup();
      statusResult.next(PUBLISHED);
      fixture.detectChanges();
      expect(el().querySelector('.reminder')?.textContent).toContain('不在上架期間（2026-03-01～2026-06-30）');
    });

    it('the reminder is not in the printed sheet', () => {
      setup();
      statusResult.next(UNPUBLISHED);
      fixture.detectChanges();
      expect(sheet().textContent).not.toContain('未公開');
    });
  });

  describe('@page rule', () => {
    it('is added on entering the page and removed on leaving', () => {
      setup();
      expect(pageRules()).toHaveSize(1);

      fixture.destroy();

      expect(pageRules()).toHaveSize(0);
    });
  });

  describe('publicityReminder', () => {
    it('returns null without a course', () => {
      expect(publicityReminder(null, 'ready', PUBLISHED, '2026-05-15')).toBeNull();
    });

    it('treats the first and last day of the schedule as public', () => {
      expect(publicityReminder(COURSE, 'ready', PUBLISHED, '2026-03-01')).toBeNull();
      expect(publicityReminder(COURSE, 'ready', PUBLISHED, '2026-06-30')).toBeNull();
    });
  });

  it('todayIso uses the local calendar date', () => {
    expect(todayIso()).toBe('2026-05-15');
  });
});
