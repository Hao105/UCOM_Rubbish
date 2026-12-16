import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { CourseDetail } from './course-detail';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';

describe('CourseDetail', () => {
  it('loads the course and shows job category labels', async () => {
    const service = jasmine.createSpyObj<CourseService>('CourseService', ['get']);
    service.get.and.returnValue(of({
      pkid: 2, title: 'Kubernetes 實戰', officialTitle: null, courseId: 'K8S-01', prodCourseId: 'K8S', friendlyUrl: 'k8s',
      displayOrder: 20, partnerPkid: 2, partnerName: 'Cisco', courseGroupPkid: null, courseGroupDescription: null,
      publishStatusPkid: 1, publishStatusDescription: 'Published', scheduleOn: '2026-03-01', scheduleOff: '2026-06-30',
      hour: 16, listPrice: 2000, learningCredit: 4, material: null, objective: null, target: null, prerequisites: null,
      outline: null, towardCertOrExam: null, note: null, otherInfo: null, canRepeat: false, jobCategoryPkids: [2],
    }));
    const lookups = jasmine.createSpyObj<LookupService>('LookupService', ['jobCategories']);
    lookups.jobCategories.and.returnValue(of([{ pkid: 2, label: '網路' }]));

    await TestBed.configureTestingModule({
      imports: [CourseDetail],
      providers: [
        provideRowAuditStub(),
        provideRouter([]), provideNoopAnimations(),
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    const fixture: ComponentFixture<CourseDetail> = TestBed.createComponent(CourseDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledWith(2);
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Kubernetes 實戰');
    expect(text).toContain('網路');
  });
});
