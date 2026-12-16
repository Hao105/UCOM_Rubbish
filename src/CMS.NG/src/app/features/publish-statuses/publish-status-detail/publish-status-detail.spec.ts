import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { PublishStatusDetail } from './publish-status-detail';
import { PublishStatusService } from '../../../core/services/publish-status.service';

describe('PublishStatusDetail', () => {
  it('shows the loaded status', async () => {
    const service = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['get']);
    service.get.and.returnValue(of({ pkid: 2, description: '上架', isDraft: false, isPublished: true, isDiscontinued: false }));
    await TestBed.configureTestingModule({
      imports: [PublishStatusDetail],
      providers: [
        provideRowAuditStub(),provideRouter([]), provideNoopAnimations(), { provide: PublishStatusService, useValue: service }],
    }).compileComponents();
    const fixture: ComponentFixture<PublishStatusDetail> = TestBed.createComponent(PublishStatusDetail);
    fixture.componentRef.setInput('id', '2');
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledWith(2);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('上架');
  });
});
