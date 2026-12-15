import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CourseDetail } from './course-detail';
import { CourseService } from '../../../core/services/course.service';
import { Course } from '../../../core/models/course.model';

describe('CourseDetail', () => {
  let fixture: ComponentFixture<CourseDetail>;
  let service: jasmine.SpyObj<CourseService>;

  const item: Course = {
    pkid: 1,
    title: 'C# 入門',
    officialTitle: null,
    courseId: 'CS101',
    prodCourseId: 'P-CS101',
    friendlyUrl: 'csharp-intro',
    displayOrder: 10,
    partnerPkid: 1,
    courseGroupPkid: 1,
    publishStatusPkid: 2,
    scheduleOn: '2026-01-01',
    scheduleOff: '2036-01-01',
    hour: 12,
    listPrice: 5000,
    learningCredit: 1.5,
    material: null,
    objective: '能撰寫 C# 程式',
    target: null,
    prerequisites: null,
    outline: null,
    towardCertOrExam: null,
    note: null,
    otherInfo: null,
    canRepeat: true,
    partnerName: 'Alpha',
    courseGroupDescription: '程式設計',
    publishStatusDescription: '已發布',
    certificationPkids: [1],
    certifications: [{ pkid: 1, label: 'Cert A (Alpha)' }],
    jobCategoryPkids: [1],
    jobCategories: [{ pkid: 1, description: '軟體工程師' }],
  };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [CourseDetail],
      providers: [provideRouter([]), { provide: CourseService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<CourseService>('CourseService', ['get']);
  });

  it('loads the course by pkid from the route and shows its fields', async () => {
    service.get.and.returnValue(of(item));
    const el = await create('1');

    expect(service.get).toHaveBeenCalledWith(1);
    expect(el.querySelector('[data-field="courseId"]')?.textContent).toContain('CS101');
    expect(el.querySelector('[data-field="scheduleOff"]')?.textContent).toContain('2036-01-01');
    expect(el.querySelector('[data-field="canRepeat"]')?.textContent).toContain('是');
    expect(el.textContent).toContain('Cert A (Alpha)');
    expect(el.textContent).toContain('軟體工程師');
  });

  it('shows a not-found message when the API returns an error', async () => {
    service.get.and.returnValue(throwError(() => new Error('404')));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99');
  });
});
