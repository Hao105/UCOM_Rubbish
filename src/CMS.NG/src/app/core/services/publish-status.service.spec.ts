import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { PublishStatusService } from './publish-status.service';

describe('PublishStatusService', () => {
  let service: PublishStatusService;
  let backend: HttpTestingController;
  const base = `${environment.apiUrl}/publish-statuses`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(PublishStatusService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('getAll GETs the collection', () => {
    service.getAll().subscribe();
    backend.expectOne(base).flush([]);
  });

  it('query POSTs the filter to /query', () => {
    service.query({ keyword: 'x' }).subscribe();
    const req = backend.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ keyword: 'x' });
    req.flush([]);
  });

  it('get GETs by pkid', () => {
    service.get(2).subscribe();
    const req = backend.expectOne(`${base}/2`);
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('create POSTs and update PUTs the request body', () => {
    const body = { pkid: 4, description: 'd', isDraft: false, isPublished: false, isDiscontinued: false };
    service.create(body).subscribe();
    backend.expectOne(base).flush({ pkid: 4 });

    service.update(body).subscribe();
    const put = backend.expectOne(base);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(body);
    put.flush(null);
  });

  it('delete DELETEs by pkid', () => {
    service.delete(3).subscribe();
    const req = backend.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
