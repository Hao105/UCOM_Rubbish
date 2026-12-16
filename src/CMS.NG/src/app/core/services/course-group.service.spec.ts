import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { CourseGroupService } from './course-group.service';

describe('CourseGroupService', () => {
  let service: CourseGroupService;
  let backend: HttpTestingController;
  const base = `${environment.apiUrl}/course-groups`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CourseGroupService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('getAll GETs the collection', () => {
    service.getAll().subscribe();
    backend.expectOne(base).flush([]);
  });

  it('query POSTs to /query', () => {
    service.query({ keyword: 'x' }).subscribe();
    const req = backend.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    req.flush([]);
  });

  it('get GETs by pkid and delete DELETEs by pkid', () => {
    service.get(1).subscribe();
    const get = backend.expectOne(`${base}/1`);
    expect(get.request.method).toBe('GET');
    get.flush({});

    service.delete(2).subscribe();
    const del = backend.expectOne(`${base}/2`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });
});
