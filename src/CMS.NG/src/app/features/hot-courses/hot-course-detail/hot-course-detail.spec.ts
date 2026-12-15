import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { HotCourseDetail } from './hot-course-detail';
import { HotCourseService } from '../../../core/services/hot-course.service';
import { HotCourse } from '../../../core/models/hot-course.model';

describe('HotCourseDetail', () => {
  let fixture: ComponentFixture<HotCourseDetail>;
  let service: jasmine.SpyObj<HotCourseService>;

  const item: HotCourse = {
    pkid: 4, displayOrder: 40, coursePkid: 1171, enable: true, courseId: 'AWTE', courseTitle: 'AWS Technical Essentials',
  };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [HotCourseDetail],
      providers: [provideRouter([]), { provide: HotCourseService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(HotCourseDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<HotCourseService>('HotCourseService', ['get']);
  });

  it('loads the row by pkid and links the course to its detail page', async () => {
    service.get.and.returnValue(of(item));
    const el = await create('4');

    expect(service.get).toHaveBeenCalledWith(4);
    expect(el.querySelector('[data-field="displayOrder"]')?.textContent).toContain('40');
    const link = el.querySelector('[data-field="course"] a') as HTMLAnchorElement;
    expect(link.textContent).toContain('AWTE');
    expect(link.getAttribute('href')).toBe('/courses/1171');
    expect(el.querySelector('[data-field="enable"]')?.textContent).toContain('啟用');
  });

  it('shows a not-found message when the API returns an error', async () => {
    service.get.and.returnValue(throwError(() => new Error('404')));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99');
  });
});
