import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { MessageService } from 'primeng/api';
import { PublishStatusForm } from './publish-status-form';
import { PublishStatusService } from '../../../core/services/publish-status.service';

describe('PublishStatusForm', () => {
  let fixture: ComponentFixture<PublishStatusForm>;
  let component: PublishStatusForm;
  let service: jasmine.SpyObj<PublishStatusService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['create', 'update', 'get']);
    service.create.and.returnValue(of({ pkid: 9 }));
    await TestBed.configureTestingModule({
      imports: [PublishStatusForm],
      providers: [
        provideRowAuditStub(),provideRouter([]), provideNoopAnimations(), MessageService, { provide: PublishStatusService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(PublishStatusForm);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('requires description and does not call the API when invalid', () => {
    component.form.patchValue({ pkid: 9, description: '' });
    component.save();

    expect(component.form.controls.description.invalid).toBeTrue();
    expect(service.create).not.toHaveBeenCalled();
  });

  it('rejects a pkid outside tinyint range', () => {
    component.form.patchValue({ pkid: 300, description: 'x' });
    expect(component.form.controls.pkid.invalid).toBeTrue();
  });

  it('creates with the entered values (description trimmed)', () => {
    component.form.patchValue({ pkid: 9, description: '  待審  ', isDraft: true });
    component.save();

    expect(service.create).toHaveBeenCalledWith({
      pkid: 9, description: '待審', isDraft: true, isPublished: false, isDiscontinued: false,
    });
  });
});
