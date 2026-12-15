import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { PartnerForm } from './partner-form';
import { PartnerService } from '../../../core/services/partner.service';
import { Partner } from '../../../core/models/partner.model';

describe('PartnerForm', () => {
  let fixture: ComponentFixture<PartnerForm>;
  let component: PartnerForm;
  let service: jasmine.SpyObj<PartnerService>;
  let router: Router;

  const item: Partner = {
    pkid: 2,
    name: 'Beta',
    appKey: 'BETA',
    nameOnPartnerMenu: 'Beta 合作',
    nameOnCourseDetailPage: 'Beta',
    displayOrder: 20,
    imageFilename: null,
  };

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [PartnerForm],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: PartnerService, useValue: service },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(PartnerForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  beforeEach(() => {
    service = jasmine.createSpyObj<PartnerService>('PartnerService', ['get', 'create', 'update']);
  });

  it('is invalid when required fields are empty', async () => {
    await create();
    component.form.patchValue({ name: '', appKey: '', nameOnPartnerMenu: '', nameOnCourseDetailPage: '', displayOrder: null });
    expect(component.form.invalid).toBeTrue();
    expect(component.form.controls.name.hasError('required')).toBeTrue();
    expect(component.form.controls.appKey.hasError('required')).toBeTrue();
    expect(component.form.controls.displayOrder.hasError('required')).toBeTrue();
  });

  it('rejects an appKey longer than 10 characters', async () => {
    await create();
    component.form.patchValue({ appKey: 'ABCDEFGHIJK' });
    expect(component.form.controls.appKey.hasError('maxlength')).toBeTrue();
  });

  it('rejects a negative displayOrder', async () => {
    await create();
    component.form.patchValue({ displayOrder: -1 });
    expect(component.form.controls.displayOrder.hasError('min')).toBeTrue();
  });

  it('create: POSTs without a pkid and navigates to the new detail page', async () => {
    service.create.and.returnValue(of({ pkid: 7 }));
    await create();
    component.form.patchValue({
      name: '  Delta  ',
      appKey: 'DELTA',
      nameOnPartnerMenu: 'Delta 合作',
      nameOnCourseDetailPage: 'Delta',
      displayOrder: 30,
      imageFilename: '',
    });

    component.save();

    expect(service.create).toHaveBeenCalledWith({
      pkid: 0,
      name: 'Delta',
      appKey: 'DELTA',
      nameOnPartnerMenu: 'Delta 合作',
      nameOnCourseDetailPage: 'Delta',
      displayOrder: 30,
      imageFilename: null,
    });
    expect(router.navigate).toHaveBeenCalledWith(['/partners', 7]);
  });

  it('edit: loads the row, shows pkid read-only and PUTs with the existing pkid', async () => {
    service.get.and.returnValue(of(item));
    service.update.and.returnValue(of(void 0));
    await create('2');

    expect(component.pkid()).toBe(2);
    expect(component.form.controls.name.value).toBe('Beta');

    component.save();

    expect(service.update).toHaveBeenCalledWith(jasmine.objectContaining({ pkid: 2, name: 'Beta' }));
    expect(router.navigate).toHaveBeenCalledWith(['/partners', 2]);
  });

  it('shows the server message on 409', async () => {
    service.create.and.returnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { message: '衝突' } })),
    );
    await create();
    component.form.patchValue({
      name: 'x',
      appKey: 'X',
      nameOnPartnerMenu: 'x',
      nameOnCourseDetailPage: 'x',
      displayOrder: 1,
    });
    const messages = TestBed.inject(MessageService);
    spyOn(messages, 'add');

    component.save();

    expect(messages.add).toHaveBeenCalledWith(jasmine.objectContaining({ severity: 'error', detail: '衝突' }));
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
