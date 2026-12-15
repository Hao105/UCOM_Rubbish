import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { PartnerService } from './partner.service';
import { Partner, PartnerRequest } from '../models/partner.model';

describe('PartnerService', () => {
  let service: PartnerService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/partners`;

  const row: Partner = {
    pkid: 1,
    name: 'Alpha',
    appKey: 'ALPHA',
    nameOnPartnerMenu: 'Alpha 合作',
    nameOnCourseDetailPage: 'Alpha',
    displayOrder: 10,
    imageFilename: null,
  };

  const request: PartnerRequest = { ...row };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PartnerService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getAll() GETs /partners', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([row]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([row]);
  });

  it('query() POSTs the filter to /partners/query', () => {
    const filter = { keyword: 'alp' };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([row]);
  });

  it('get() GETs /partners/{pkid}', () => {
    service.get(1).subscribe((r) => expect(r.name).toBe('Alpha'));
    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(row);
  });

  it('create() POSTs the request and returns the new pkid', () => {
    service.create(request).subscribe((res) => expect(res.pkid).toBe(5));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush({ pkid: 5 });
  });

  it('update() PUTs to /partners with pkid in the body', () => {
    service.update(request).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(1);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /partners/{pkid}', () => {
    service.delete(3).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
