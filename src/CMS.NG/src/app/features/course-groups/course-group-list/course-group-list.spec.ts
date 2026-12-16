import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseGroupList, FILTERS_KEY } from './course-group-list';
import { CourseGroupService } from '../../../core/services/course-group.service';

describe('CourseGroupList', () => {
  let fixture: ComponentFixture<CourseGroupList>;
  let component: CourseGroupList;
  let service: jasmine.SpyObj<CourseGroupService>;

  beforeEach(async () => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<CourseGroupService>('CourseGroupService', ['query', 'delete']);
    service.query.and.returnValue(of([{ pkid: 1, description: '網路安全' }, { pkid: 2, description: '雲端運算' }]));
    await TestBed.configureTestingModule({
      imports: [CourseGroupList],
      providers: [provideRouter([]), provideNoopAnimations(), MessageService, { provide: CourseGroupService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseGroupList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('renders one row per course group', () => {
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('search() persists the trimmed keyword', () => {
    component.filters = { keyword: ' 雲端 ' };
    component.search();
    expect(service.query).toHaveBeenCalledWith({ keyword: '雲端' });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).keyword).toBe('雲端');
  });
});
