import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { PublishStatusForm } from './publish-status-form';
import { PublishStatusService } from '../../../core/services/publish-status.service';
import { PublishStatus } from '../../../core/models/publish-status.model';

describe('PublishStatusForm', () => {
  let fixture: ComponentFixture<PublishStatusForm>;
  let component: PublishStatusForm;
  let service: jasmine.SpyObj<PublishStatusService>;
  let router: Router;

  const item: PublishStatus = {
    pkid: 2,
    description: '已發布',
    isDraft: false,
    isPublished: true,
    isDiscontinued: false,
  };

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [PublishStatusForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: PublishStatusService, useValue: service },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(PublishStatusForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<PublishStatusService>('PublishStatusService', ['get', 'create', 'update']);
  });

  it('is invalid when pkid or description is empty', async () => {
    await create();
    component.form.patchValue({ pkid: null, description: '' });
    expect(component.form.invalid).toBeTrue();
    expect(component.form.controls.pkid.hasError('required')).toBeTrue();
    expect(component.form.controls.description.hasError('required')).toBeTrue();
  });

  it('rejects a pkid outside tinyint range', async () => {
    await create();
    component.form.patchValue({ pkid: 300, description: 'x' });
    expect(component.form.controls.pkid.hasError('max')).toBeTrue();
  });

  it('create: POSTs the caller-supplied pkid and navigates to the new detail page', async () => {
    service.create.and.returnValue(of({ pkid: 4 }));
    await create();
    component.form.patchValue({ pkid: 4, description: '  待審  ', isDraft: true });

    component.save();

    expect(service.create).toHaveBeenCalledWith({
      pkid: 4,
      description: '待審',
      isDraft: true,
      isPublished: false,
      isDiscontinued: false,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/publish-statuses', 4]);
  });

  it('edit: loads the row, disables pkid and PUTs with the existing pkid', async () => {
    service.get.and.returnValue(of(item));
    service.update.and.returnValue(of(void 0));
    await create('2');

    expect(component.form.controls.pkid.disabled).toBeTrue();
    component.save();

    expect(service.update).toHaveBeenCalledWith(jasmine.objectContaining({ pkid: 2, description: '已發布' }));
    expect(router.navigate).toHaveBeenCalledWith(['/publish-statuses', 2]);
  });

  it('shows the server message on 409 duplicate pkid', async () => {
    service.create.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { message: '主代碼 1 已存在' } })));
    await create();
    component.form.patchValue({ pkid: 1, description: 'dup' });
    const messages = TestBed.inject(MessageService);
    spyOn(messages, 'add');

    component.save();

    expect(messages.add).toHaveBeenCalledWith(
      jasmine.objectContaining({ severity: 'error', detail: '主代碼 1 已存在' }),
    );
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
