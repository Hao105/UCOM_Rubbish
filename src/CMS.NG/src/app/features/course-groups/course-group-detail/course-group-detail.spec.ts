import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { CourseGroupDetail } from './course-group-detail';
import { CourseGroupService } from '../../../core/services/course-group.service';

describe('CourseGroupDetail', () => {
  it('loads and shows the course group', async () => {
    const service = jasmine.createSpyObj<CourseGroupService>('CourseGroupService', ['get']);
    service.get.and.returnValue(of({ pkid: 2, description: '雲端運算' }));
    await TestBed.configureTestingModule({
      imports: [CourseGroupDetail],
      providers: [
        provideRowAuditStub(),provideRouter([]), provideNoopAnimations(), { provide: CourseGroupService, useValue: service }],
    }).compileComponents();
    const fixture: ComponentFixture<CourseGroupDetail> = TestBed.createComponent(CourseGroupDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledWith(2);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('雲端運算');
  });
});
