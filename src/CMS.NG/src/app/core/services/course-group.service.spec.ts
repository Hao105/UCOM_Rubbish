import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { CourseGroupService } from './course-group.service';
import { CourseGroup, CourseGroupRequest } from '../models/course-group.model';

describe('CourseGroupService', () => {
  let service: CourseGroupService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/course-groups`;

  const row: CourseGroup = { pkid: 1, description: '程式設計' };
  const request: CourseGroupRequest = { pkid: 1, description: '程式設計' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CourseGroupService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getAll() GETs /course-groups', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([row]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([row]);
  });

  it('query() POSTs the filter to /course-groups/query', () => {
    const filter = { keyword: '程' };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([row]);
  });

  it('get() GETs /course-groups/{pkid}', () => {
    service.get(1).subscribe((r) => expect(r.description).toBe('程式設計'));
    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(row);
  });

  it('create() POSTs the request and returns the new pkid', () => {
    service.create({ pkid: 0, description: '資安' }).subscribe((res) => expect(res.pkid).toBe(4));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.description).toBe('資安');
    req.flush({ pkid: 4 });
  });

  it('update() PUTs to /course-groups with pkid in the body', () => {
    service.update(request).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(1);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /course-groups/{pkid}', () => {
    service.delete(3).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
