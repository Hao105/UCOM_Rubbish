import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { FeaturedPromoItemList, FILTERS_KEY, CLIPBOARD_KEY, weekStart, weekEnd } from './featured-promo-item-list';
import { FeaturedPromoItemService } from '../../../core/services/featured-promo-item.service';
import { LookupService } from '../../../core/services/lookup.service';
import { FeaturedPromoItem, TrainingCenterLookup } from '../../../core/models/featured-promo-item.model';
import { parseIso, toIso } from '../../../core/utils/date.util';

describe('FeaturedPromoItemList', () => {
  let fixture: ComponentFixture<FeaturedPromoItemList>;
  let component: FeaturedPromoItemList;
  let service: jasmine.SpyObj<FeaturedPromoItemService>;
  let lookups: jasmine.SpyObj<LookupService>;

  const centers: TrainingCenterLookup[] = [
    { pkid: 1, name: '台北' },
    { pkid: 2, name: '台中' },
  ];

  const rows: FeaturedPromoItem[] = [
    { pkid: 1, scheduleOn: '2026-12-14', trainingCenterPkid: 1, trainingCenterName: '台北', slot: 1, promotionPkid: 100, promoCode: 'PROMO-A', topic: 'Topic A', description: 'Desc A' },
    { pkid: 2, scheduleOn: '2026-12-14', trainingCenterPkid: 1, trainingCenterName: '台北', slot: 2, promotionPkid: 101, promoCode: 'PROMO-B', topic: 'Topic B', description: 'Desc B' },
  ];

  async function create(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [FeaturedPromoItemList],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        MessageService,
        { provide: FeaturedPromoItemService, useValue: service },
        { provide: LookupService, useValue: lookups },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(FeaturedPromoItemList);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  beforeEach(() => {
    sessionStorage.clear();
    // Saved filter so tests don't depend on today's date.
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify({ trainingCenterPkid: 1, weekOf: '2026-12-16' }));

    service = jasmine.createSpyObj<FeaturedPromoItemService>('FeaturedPromoItemService', ['query', 'delete']);
    service.query.and.returnValue(of(rows));
    service.delete.and.returnValue(of(void 0));

    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['trainingCenters']);
    lookups.trainingCenters.and.returnValue(of(centers));
  });

  afterEach(() => sessionStorage.clear());

  it('loads the centers, then queries the saved center and week on init', async () => {
    await create();

    expect(lookups.trainingCenters).toHaveBeenCalledTimes(1);
    expect(service.query).toHaveBeenCalledWith({ trainingCenterPkid: 1, weekOf: '2026-12-16' });
  });

  it('renders one row per item and shows the Monday–Sunday week label', async () => {
    await create();

    const bodyRows = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(bodyRows.length).toBe(2);
    expect(bodyRows[0].textContent).toContain('PROMO-A');
    expect(fixture.nativeElement.querySelector('.week-label').textContent).toContain('2026-12-14 ～ 2026-12-20');
  });

  it('selectCenter() queries the chosen TrainingCenter and persists it', async () => {
    await create();

    component.selectCenter(2);

    expect(service.query).toHaveBeenCalledWith({ trainingCenterPkid: 2, weekOf: '2026-12-16' });
    expect(JSON.parse(sessionStorage.getItem(FILTERS_KEY)!).trainingCenterPkid).toBe(2);
  });

  it('shiftWeek() moves the week by seven days and reloads', async () => {
    await create();

    component.shiftWeek(1);

    expect(service.query).toHaveBeenCalledWith({ trainingCenterPkid: 1, weekOf: '2026-12-23' });
    component.shiftWeek(-2);
    expect(service.query).toHaveBeenCalledWith({ trainingCenterPkid: 1, weekOf: '2026-12-09' });
  });

  it('weekStart()/weekEnd() treat Sunday as the end of the Monday-based week', () => {
    const sunday = new Date(2026, 11, 20); // 2026-12-20
    expect(toIso(weekStart(sunday))).toBe('2026-12-14');
    expect(toIso(weekEnd(sunday))).toBe('2026-12-20');
    expect(toIso(weekStart(new Date(2026, 11, 14)))).toBe('2026-12-14');
  });

  it('copy() stores the row in the clipboard for the New form', async () => {
    await create();

    component.copy(rows[1]);

    expect(JSON.parse(sessionStorage.getItem(CLIPBOARD_KEY)!)).toEqual(rows[1]);
  });

  it('confirmDelete() deletes after confirmation and reloads', async () => {
    await create();
    const confirm = fixture.debugElement.injector.get(ConfirmationService);
    spyOn(confirm, 'confirm').and.callFake((c) => {
      c.accept?.();
      return confirm;
    });

    component.confirmDelete(rows[1]);

    expect(service.delete).toHaveBeenCalledWith(2);
    expect(service.query).toHaveBeenCalledTimes(2);
  });

  it('keeps parseIso/toIso round-trip for the week anchor', () => {
    expect(toIso(parseIso('2026-12-16'))).toBe('2026-12-16');
  });
});
