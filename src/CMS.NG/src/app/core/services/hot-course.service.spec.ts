import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { HotCourseService } from './hot-course.service';
import { HotCourse, HotCourseRequest } from '../models/hot-course.model';

describe('HotCourseService', () => {
  let service: HotCourseService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/hot-courses`;

  const row: HotCourse = {
    pkid: 2, displayOrder: 20, coursePkid: 796, enable: true, courseId: 'UAIVBD', courseTitle: 'AI 開發養成班',
  };
  const request: HotCourseRequest = { pkid: 2, displayOrder: 20, coursePkid: 796, enable: true };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(HotCourseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getAll() GETs /hot-courses', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([row]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([row]);
  });

  it('query() POSTs the filter to /hot-courses/query', () => {
    const filter = { keyword: 'AI', coursePkid: 796, enable: true };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([row]);
  });

  it('get() GETs /hot-courses/{pkid}', () => {
    service.get(2).subscribe((r) => expect(r.courseId).toBe('UAIVBD'));
    const req = http.expectOne(`${base}/2`);
    expect(req.request.method).toBe('GET');
    req.flush(row);
  });

  it('create() POSTs the request and returns the new pkid', () => {
    service.create({ ...request, pkid: 0 }).subscribe((res) => expect(res.pkid).toBe(11));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.coursePkid).toBe(796);
    req.flush({ pkid: 11 });
  });

  it('update() PUTs to /hot-courses with pkid in the body', () => {
    service.update(request).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(2);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /hot-courses/{pkid}', () => {
    service.delete(2).subscribe();
    const req = http.expectOne(`${base}/2`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
