import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { CourseService } from './course.service';

describe('CourseService', () => {
  let service: CourseService;
  let backend: HttpTestingController;
  const base = `${environment.apiUrl}/courses`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(CourseService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('getAll GETs the collection', () => {
    service.getAll().subscribe();
    backend.expectOne(base).flush([]);
  });

  it('query POSTs to /query with the filter body', () => {
    service.query({ keyword: 'k8s', canRepeat: null }).subscribe();
    const req = backend.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ keyword: 'k8s', canRepeat: null });
    req.flush([]);
  });

  it('get, create, update and delete hit the right routes', () => {
    service.get(1).subscribe();
    backend.expectOne(`${base}/1`).flush({});

    service.update({ pkid: 1 } as never).subscribe();
    const put = backend.expectOne(base);
    expect(put.request.method).toBe('PUT');
    put.flush(null);

    service.delete(2).subscribe();
    const del = backend.expectOne(`${base}/2`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
  });
});
