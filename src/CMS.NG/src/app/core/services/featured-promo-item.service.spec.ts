import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { FeaturedPromoItemService } from './featured-promo-item.service';
import {
  FeaturedPromoItem,
  FeaturedPromoItemRequest,
} from '../models/featured-promo-item.model';

describe('FeaturedPromoItemService', () => {
  let service: FeaturedPromoItemService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/featured-promo-items`;

  const row: FeaturedPromoItem = {
    pkid: 1,
    scheduleOn: '2026-12-14',
    trainingCenterPkid: 1,
    trainingCenterName: '台北',
    slot: 1,
    promotionPkid: 100,
    promoCode: 'PROMO-A',
    topic: 'Topic A',
    description: 'Desc A',
  };

  const request: FeaturedPromoItemRequest = {
    pkid: 1,
    scheduleOn: '2026-12-14',
    trainingCenterPkid: 1,
    slot: 1,
    promotionPkid: 100,
    topic: 'Topic A',
    description: 'Desc A',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(FeaturedPromoItemService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('query() POSTs the filter to /query', () => {
    const filter = { trainingCenterPkid: 1, weekOf: '2026-12-16' };
    service.query(filter).subscribe((rows) => expect(rows).toEqual([row]));

    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([row]);
  });

  it('get() GETs /{pkid}', () => {
    service.get(1).subscribe((r) => expect(r).toEqual(row));

    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(row);
  });

  it('findPromotion() GETs /promotions/{code} and encodes the code', () => {
    service.findPromotion('A/B 1').subscribe();

    const req = http.expectOne(`${base}/promotions/A%2FB%201`);
    expect(req.request.method).toBe('GET');
    req.flush({ pkid: 1, promoCode: 'A/B 1', topic: 'T' });
  });

  it('create() POSTs to the collection and returns the new pkid', () => {
    service.create(request).subscribe((res) => expect(res.pkid).toBe(7));

    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush({ pkid: 7 });
  });

  it('update() PUTs to the collection with pkid in the body', () => {
    service.update(request).subscribe();

    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(1);
    req.flush(null);
  });

  it('delete() DELETEs /{pkid}', () => {
    service.delete(2).subscribe();

    const req = http.expectOne(`${base}/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
