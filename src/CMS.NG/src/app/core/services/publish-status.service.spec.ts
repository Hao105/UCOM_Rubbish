import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { PublishStatusService } from './publish-status.service';
import { PublishStatus, PublishStatusRequest } from '../models/publish-status.model';

describe('PublishStatusService', () => {
  let service: PublishStatusService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/publish-statuses`;

  const row: PublishStatus = {
    pkid: 1,
    description: '草稿',
    isDraft: true,
    isPublished: false,
    isDiscontinued: false,
  };

  const request: PublishStatusRequest = {
    pkid: 4,
    description: '待審',
    isDraft: true,
    isPublished: false,
    isDiscontinued: false,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(PublishStatusService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getAll() GETs /publish-statuses', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([row]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([row]);
  });

  it('query() POSTs the filter to /publish-statuses/query', () => {
    const filter = { keyword: '草', isDraft: true, isPublished: null, isDiscontinued: null };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([row]);
  });

  it('get() GETs /publish-statuses/{pkid}', () => {
    service.get(1).subscribe((r) => expect(r.description).toBe('草稿'));
    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(row);
  });

  it('create() POSTs the request including the caller-supplied pkid', () => {
    service.create(request).subscribe((res) => expect(res.pkid).toBe(4));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(request);
    req.flush({ pkid: 4 });
  });

  it('update() PUTs to /publish-statuses with pkid in the body', () => {
    service.update({ ...request, pkid: 1 }).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(1);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /publish-statuses/{pkid}', () => {
    service.delete(3).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
