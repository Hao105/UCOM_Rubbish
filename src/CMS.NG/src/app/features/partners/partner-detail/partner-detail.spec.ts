import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { PartnerDetail } from './partner-detail';
import { PartnerService } from '../../../core/services/partner.service';

describe('PartnerDetail', () => {
  it('loads and shows the partner', async () => {
    const service = jasmine.createSpyObj<PartnerService>('PartnerService', ['get']);
    service.get.and.returnValue(of({ pkid: 2, name: 'Cisco', appKey: 'CS', nameOnPartnerMenu: '思科', nameOnCourseDetailPage: 'Cisco', displayOrder: 20, imageFilename: null }));
    await TestBed.configureTestingModule({
      imports: [PartnerDetail],
      providers: [
        provideRowAuditStub(),provideRouter([]), provideNoopAnimations(), { provide: PartnerService, useValue: service }],
    }).compileComponents();
    const fixture: ComponentFixture<PartnerDetail> = TestBed.createComponent(PartnerDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledWith(2);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Cisco');
  });
});
