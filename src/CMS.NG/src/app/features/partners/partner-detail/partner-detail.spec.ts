import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { PartnerDetail } from './partner-detail';
import { PartnerService } from '../../../core/services/partner.service';
import { Partner } from '../../../core/models/partner.model';

describe('PartnerDetail', () => {
  let fixture: ComponentFixture<PartnerDetail>;
  let service: jasmine.SpyObj<PartnerService>;

  const item: Partner = {
    pkid: 2,
    name: 'Beta',
    appKey: 'BETA',
    nameOnPartnerMenu: 'Beta 合作',
    nameOnCourseDetailPage: 'Beta',
    displayOrder: 20,
    imageFilename: 'beta.png',
  };

  async function create(id: string): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [PartnerDetail],
      providers: [provideRouter([]), { provide: PartnerService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(PartnerDetail);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    return fixture.nativeElement;
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<PartnerService>('PartnerService', ['get']);
  });

  it('loads the partner by pkid from the route and shows its fields', async () => {
    service.get.and.returnValue(of(item));
    const el = await create('2');

    expect(service.get).toHaveBeenCalledWith(2);
    expect(el.querySelector('[data-field="name"]')?.textContent).toContain('Beta');
    expect(el.querySelector('[data-field="appKey"]')?.textContent).toContain('BETA');
    expect(el.querySelector('[data-field="imageFilename"]')?.textContent).toContain('beta.png');
  });

  it('shows a not-found message when the API returns an error', async () => {
    service.get.and.returnValue(throwError(() => new Error('404')));
    const el = await create('99');

    expect(el.textContent).toContain('找不到主代碼 99');
  });
});
