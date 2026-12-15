import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CourseGroupDetail } from './course-group-detail';
import { CourseGroupService } from '../../../core/services/course-group.service';
import { CourseGroup } from '../../../core/models/course-group.model';

describe('CourseGroupDetail', () => {
  let fixture: ComponentFixture<CourseGroupDetail>;
  let service: jasmine.SpyObj<CourseGroupService>;

  const item: CourseGroup = { pkid: 2, description: '資料分析' };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [CourseGroupDetail],
      providers: [provideRouter([]), { provide: CourseGroupService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseGroupDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<CourseGroupService>('CourseGroupService', ['get']);
  });

  it('loads the group by pkid from the route and shows its fields', async () => {
    service.get.and.returnValue(of(item));
    const el = await create('2');

    expect(service.get).toHaveBeenCalledWith(2);
    expect(el.querySelector('[data-field="description"]')?.textContent).toContain('資料分析');
  });

  it('shows a not-found message when the API returns an error', async () => {
    service.get.and.returnValue(throwError(() => new Error('404')));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99');
  });
});
