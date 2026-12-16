import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { MessageService } from 'primeng/api';
import { FeaturedPromoItemForm } from './featured-promo-item-form';
import { CLIPBOARD_KEY } from '../featured-promo-item-list/featured-promo-item-list';
import { FeaturedPromoItemService } from '../../../core/services/featured-promo-item.service';
import { LookupService } from '../../../core/services/lookup.service';
import { FeaturedPromoItem, TrainingCenterLookup } from '../../../core/models/featured-promo-item.model';

describe('FeaturedPromoItemForm', () => {
  let fixture: ComponentFixture<FeaturedPromoItemForm>;
  let component: FeaturedPromoItemForm;
  let service: jasmine.SpyObj<FeaturedPromoItemService>;
  let lookups: jasmine.SpyObj<LookupService>;
  let router: Router;

  const centers: TrainingCenterLookup[] = [{ pkid: 1, name: '台北' }, { pkid: 2, name: '台中' }];

  const item: FeaturedPromoItem = {
    pkid: 5,
    scheduleOn: '2026-12-14',
    trainingCenterPkid: 1,
    trainingCenterName: '台北',
    slot: 2,
    promotionPkid: 101,
    promoCode: 'PROMO-B',
    topic: 'Topic B',
    description: 'Desc B',
  };

  async function create(id?: string): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [FeaturedPromoItemForm],
      providers: [
        provideRowAuditStub(),
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: FeaturedPromoItemService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    fixture = TestBed.createComponent(FeaturedPromoItemForm);
    component = fixture.componentInstance;
    if (id) fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
  }

  function fillValid(): void {
    component.form.patchValue({
      scheduleOn: new Date(2026, 11, 16),
      trainingCenterPkid: 1,
      slot: 1,
      promoCode: 'PROMO-A',
      promotionPkid: 100,
      topic: 'New topic',
      description: 'New description',
    });
  }

  beforeEach(() => {
    sessionStorage.clear();
    service = jasmine.createSpyObj<FeaturedPromoItemService>('FeaturedPromoItemService', ['get', 'create', 'update', 'findPromotion']);
    service.create.and.returnValue(of({ pkid: 9 }));
    service.update.and.returnValue(of(void 0));
    service.get.and.returnValue(of(item));
    service.findPromotion.and.returnValue(of({ pkid: 100, promoCode: 'PROMO-A', topic: 'Topic A' }));

    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['trainingCenters']);
    lookups.trainingCenters.and.returnValue(of(centers));
  });

  afterEach(() => sessionStorage.clear());

  it('New form starts empty and is invalid until every required field is set', async () => {
    await create();

    expect(component.isEdit).toBeFalse();
    expect(component.form.invalid).toBeTrue();
    expect(component.form.controls.promotionPkid.hasError('required')).toBeTrue();
    expect(component.slotValue).toBe(1);
  });

  it('Edit form loads the existing row into the fields', async () => {
    await create('5');

    expect(service.get).toHaveBeenCalledWith(5);
    expect(component.pkid()).toBe(5);
    expect(component.form.controls.promoCode.value).toBe('PROMO-B');
    expect(component.form.controls.promotionPkid.value).toBe(101);
    expect(component.slotValue).toBe(2);
  });

  it('adjustSlot() moves the slot with + / − and clamps it to 1–3', async () => {
    await create();

    component.adjustSlot(1);
    expect(component.slotValue).toBe(2);
    component.adjustSlot(1);
    component.adjustSlot(1);
    expect(component.slotValue).toBe(3);
    component.adjustSlot(-1);
    expect(component.slotValue).toBe(2);
    component.adjustSlot(-5);
    expect(component.slotValue).toBe(1);
  });

  it('lookupPromo() stores the Promotion2 pkid and shows its topic as a hint', async () => {
    await create();
    component.form.controls.promoCode.setValue('PROMO-A');

    component.lookupPromo();

    expect(service.findPromotion).toHaveBeenCalledWith('PROMO-A');
    expect(component.form.controls.promotionPkid.value).toBe(100);
    expect(component.promoTopic()).toBe('Topic A');
  });

  it('lookupPromo() clears the pkid and warns when the code is unknown', async () => {
    await create();
    component.form.patchValue({ promotionPkid: 100 });
    service.findPromotion.and.returnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    component.form.controls.promoCode.setValue('NOPE');

    component.lookupPromo();

    expect(component.form.controls.promotionPkid.value).toBeNull();
    expect(component.promoTopic()).toBeNull();
  });

  it('editing PromoCode after a lookup invalidates the looked-up pkid', async () => {
    await create();
    fillValid();
    expect(component.form.valid).toBeTrue();

    component.promoChanged();

    expect(component.form.controls.promotionPkid.value).toBeNull();
    expect(component.form.invalid).toBeTrue();
  });

  it('paste() loads the copied row into the New form (without its pkid)', async () => {
    sessionStorage.setItem(CLIPBOARD_KEY, JSON.stringify(item));
    await create();

    component.pasteFromClipboard();

    expect(component.isEdit).toBeFalse();
    expect(component.pkid()).toBeNull();
    expect(component.form.controls.promoCode.value).toBe('PROMO-B');
    expect(component.form.controls.trainingCenterPkid.value).toBe(1);
    expect(component.slotValue).toBe(2);
    expect(component.form.controls.scheduleOn.value?.getFullYear()).toBe(2026);
  });

  it('save() on create POSTs a request with yyyy-MM-dd date and navigates to the list', async () => {
    await create();
    fillValid();

    component.save();

    expect(service.create).toHaveBeenCalledWith({
      pkid: 0,
      scheduleOn: '2026-12-16',
      trainingCenterPkid: 1,
      slot: 1,
      promotionPkid: 100,
      topic: 'New topic',
      description: 'New description',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/featured-promo-items']);
  });

  it('save() on edit PUTs with the existing pkid', async () => {
    await create('5');

    component.save();

    expect(service.update).toHaveBeenCalledWith(jasmine.objectContaining({ pkid: 5, promotionPkid: 101 }));
    expect(router.navigate).toHaveBeenCalledWith(['/featured-promo-items']);
  });

  it('save() does not call the API when the form is invalid', async () => {
    await create();

    component.save();

    expect(service.create).not.toHaveBeenCalled();
    expect(component.form.controls.topic.touched).toBeTrue();
  });

  it('save() shows the server message on 409 (duplicate slot) and stays on the form', async () => {
    await create();
    fillValid();
    service.create.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { message: '同一時段已有上稿項目' },
    })));

    component.save();

    expect(component.saving()).toBeFalse();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
