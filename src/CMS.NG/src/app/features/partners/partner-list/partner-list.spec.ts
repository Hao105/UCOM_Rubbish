import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { PartnerList, FILTERS_KEY } from './partner-list';
import { PartnerService } from '../../../core/services/partner.service';
import { Partner } from '../../../core/models/partner.model';

describe('PartnerList', () => {
  let fixture: ComponentFixture<PartnerList>;
  let component: PartnerList;
  let service: jasmine.SpyObj<PartnerService>;

  const rows: Partner[] = [
    { pkid: 1, name: 'Microsoft', appKey: 'MS', nameOnPartnerMenu: '微軟', nameOnCourseDetailPage: 'Microsoft', displayOrder: 10, imageFilename: null },
    { pkid: 2, name: 'Cisco', appKey: 'CS', nameOnPartnerMenu: '思科', nameOnCourseDetailPage: 'Cisco', displayOrder: 20, imageFilename: null },
  ];

  beforeEach(async () => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<PartnerService>('PartnerService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    await TestBed.configureTestingModule({
      imports: [PartnerList],
      providers: [provideRouter([]), provideNoopAnimations(), MessageService, { provide: PartnerService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(PartnerList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('loads partners on init and renders one row per partner', () => {
    expect(service.query).toHaveBeenCalledTimes(1);
    expect(fixture.nativeElement.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('search() persists the keyword and trims it', () => {
    component.filters = { keyword: '  思科 ' };
    component.search();
    expect(service.query).toHaveBeenCalledWith({ keyword: '思科' });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).keyword).toBe('思科');
  });
});
