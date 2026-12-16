import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { CourseList } from './course-list';
import { Course } from '../../../core/models/course.model';
import { CourseService } from '../../../core/services/course.service';
import { LookupService } from '../../../core/services/lookup.service';

function course(pkid: number, title: string): Course {
  return {
    pkid, title, officialTitle: null, courseId: 'C' + pkid, prodCourseId: 'P' + pkid, friendlyUrl: 'u' + pkid,
    displayOrder: pkid, partnerPkid: 1, partnerName: 'Microsoft', courseGroupPkid: null, courseGroupDescription: null,
    publishStatusPkid: 1, publishStatusDescription: 'Published', scheduleOn: '2026-01-01', scheduleOff: '2026-12-31',
    hour: 8, listPrice: 1000, learningCredit: 2, material: null, objective: null, target: null, prerequisites: null,
    outline: null, towardCertOrExam: null, note: null, otherInfo: null, canRepeat: true, jobCategoryPkids: [1, 2],
  };
}

describe('CourseList in-place editing', () => {
  let fixture: ComponentFixture<CourseList>;
  let component: CourseList;
  let service: jasmine.SpyObj<CourseService>;

  beforeEach(async () => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<CourseService>('CourseService', ['query', 'get', 'update', 'delete']);
    service.query.and.returnValue(of([course(1, 'Azure 入門'), course(2, 'Kubernetes 實戰')]));
    service.get.and.callFake((pkid: number) => of(course(pkid, pkid === 1 ? 'Azure 入門' : 'Kubernetes 實戰')));
    service.update.and.returnValue(of(undefined));
    const lookups = jasmine.createSpyObj<LookupService>('LookupService',
      ['partners', 'courseGroups', 'publishStatuses', 'jobCategories']);
    lookups.partners.and.returnValue(of([{ pkid: 1, label: 'Microsoft' }]));
    lookups.courseGroups.and.returnValue(of([]));
    lookups.publishStatuses.and.returnValue(of([{ pkid: 1, label: 'Published' }, { pkid: 2, label: 'Draft' }]));
    lookups.jobCategories.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [CourseList],
      providers: [
        provideRouter([]), provideNoopAnimations(), MessageService,
        { provide: CourseService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CourseList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  /** Cell of the first row (pkid 1) for a column. */
  function cell(field: string, rowIndex = 0): HTMLElement {
    const row = (fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')[rowIndex] as HTMLElement;
    return row.querySelector(`td[data-field="${field}"]`) as HTMLElement;
  }

  function dblclick(el: HTMLElement): void {
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    fixture.detectChanges();
  }

  function typeInto(input: HTMLInputElement, value: string): void {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('double-click enters edit mode; a single click does not', () => {
    const td = cell('title');
    td.click();
    fixture.detectChanges();
    expect(td.querySelector('input')).toBeNull();

    dblclick(td);
    expect(td.querySelector('input')).not.toBeNull();
  });

  it('read-only columns (pkid, 原廠, 課程群組) cannot be edited', () => {
    for (const field of ['pkid', 'partnerName', 'courseGroupDescription']) {
      dblclick(cell(field));
      expect(component.editing).toBeNull();
      expect(cell(field).querySelector('input')).toBeNull();
    }
  });

  it('blur loads the full record and saves the changed field', () => {
    dblclick(cell('title'));
    const input = cell('title').querySelector('input') as HTMLInputElement;
    typeInto(input, 'New Title');

    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledWith(1);
    expect(service.update).toHaveBeenCalledWith(jasmine.objectContaining({ pkid: 1, title: 'New Title' }));
    // The job categories survive the PUT because they come from the loaded record.
    expect(service.update.calls.mostRecent().args[0].jobCategoryPkids).toEqual([1, 2]);
    expect(component.items()[0].title).toBe('New Title');
    expect(component.editing).toBeNull();
  });

  it('a validation error keeps the editor open and does not save', () => {
    dblclick(cell('title'));
    const input = cell('title').querySelector('input') as HTMLInputElement;
    typeInto(input, '   ');

    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(service.update).not.toHaveBeenCalled();
    expect(component.editing).not.toBeNull();
    expect(cell('title').querySelector('input')).not.toBeNull();
    expect(cell('title').querySelector('.error')?.textContent).toContain('必填');
  });

  it('a server failure closes the editor and keeps the previous value', () => {
    service.update.and.returnValue(throwError(() => ({ status: 500, error: {} })));
    dblclick(cell('title'));
    const input = cell('title').querySelector('input') as HTMLInputElement;
    typeInto(input, 'Will Fail');

    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(service.update).toHaveBeenCalled();
    expect(component.editing).toBeNull();
    expect(component.items()[0].title).toBe('Azure 入門');
    expect(cell('title').textContent).toContain('Azure 入門');
  });

  it('an unchanged value closes the editor without calling the API', () => {
    dblclick(cell('title'));
    const input = cell('title').querySelector('input') as HTMLInputElement;
    typeInto(input, 'Azure 入門');

    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(service.get).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(component.editing).toBeNull();
  });
});
