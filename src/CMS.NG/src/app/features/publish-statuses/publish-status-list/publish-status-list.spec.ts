import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { PublishStatusList, FILTERS_KEY } from './publish-status-list';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { PublishStatus } from '../../../core/models/publish-status.model';

describe('PublishStatusList', () => {
  let fixture: ComponentFixture<PublishStatusList>;
  let component: PublishStatusList;
  let service: jasmine.SpyObj<PublishStatusService>;

  const rows: PublishStatus[] = [
    { pkid: 1, description: '草稿', isDraft: true, isPublished: false, isDiscontinued: false },
    { pkid: 2, description: '上架', isDraft: false, isPublished: true, isDiscontinued: false },
  ];

  beforeEach(async () => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    await TestBed.configureTestingModule({
      imports: [PublishStatusList],
      providers: [provideRouter([]), provideNoopAnimations(), MessageService, { provide: PublishStatusService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(PublishStatusList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('loads items on init and renders one row per status', () => {
    expect(service.query).toHaveBeenCalledWith(jasmine.objectContaining({ keyword: null }));
    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);
    expect(bodyRows[1].textContent).toContain('上架');
  });

  it('search() persists filters and treats unchecked flags as no filter', () => {
    component.filters = { keyword: ' 上 ', isDraft: false, isPublished: true, isDiscontinued: false };
    component.search();

    expect(service.query).toHaveBeenCalledWith({ keyword: '上', isDraft: null, isPublished: true, isDiscontinued: null });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).isPublished).toBeTrue();
  });
});
