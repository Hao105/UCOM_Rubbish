import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { PartnerForm } from './partner-form';
import { PartnerService } from '../../../core/services/partner.service';

describe('PartnerForm', () => {
  let fixture: ComponentFixture<PartnerForm>;
  let component: PartnerForm;
  let service: jasmine.SpyObj<PartnerService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<PartnerService>('PartnerService', ['create', 'update', 'get']);
    service.create.and.returnValue(of({ pkid: 5 }));
    await TestBed.configureTestingModule({
      imports: [PartnerForm],
      providers: [
        provideRowAuditStub(),provideRouter([]), provideNoopAnimations(), MessageService, { provide: PartnerService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(PartnerForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('does not call the API when required fields are empty', () => {
    component.save();
    expect(component.form.invalid).toBeTrue();
    expect(service.create).not.toHaveBeenCalled();
  });

  it('creates with trimmed values and a null image when blank', () => {
    component.form.patchValue({
      name: ' Oracle ', appKey: 'OR', nameOnPartnerMenu: '甲骨文', nameOnCourseDetailPage: 'Oracle', displayOrder: 30, imageFilename: ' ',
    });
    component.save();
    expect(service.create).toHaveBeenCalledWith({
      pkid: 0, name: 'Oracle', appKey: 'OR', nameOnPartnerMenu: '甲骨文', nameOnCourseDetailPage: 'Oracle', displayOrder: 30, imageFilename: null,
    });
  });
});
