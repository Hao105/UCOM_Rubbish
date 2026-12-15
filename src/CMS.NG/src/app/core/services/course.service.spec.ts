import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { CourseService } from './course.service';
import { Course, CourseRequest } from '../models/course.model';

describe('CourseService', () => {
  let service: CourseService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/courses`;

  const row: Course = {
    pkid: 1,
    title: 'C# 入門',
    officialTitle: null,
    courseId: 'CS101',
    prodCourseId: 'P-CS101',
    friendlyUrl: 'csharp-intro',
    displayOrder: 10,
    partnerPkid: 1,
    courseGroupPkid: 1,
    publishStatusPkid: 2,
    scheduleOn: '2026-01-01',
    scheduleOff: '2036-01-01',
    hour: 12,
    listPrice: 5000,
    learningCredit: 1.5,
    material: null,
    objective: null,
    target: null,
    prerequisites: null,
    outline: null,
    towardCertOrExam: null,
    note: null,
    otherInfo: null,
    canRepeat: true,
    partnerName: 'Alpha',
    courseGroupDescription: '程式設計',
    publishStatusDescription: '已發布',
    certificationPkids: [1],
    certifications: [{ pkid: 1, label: 'Cert A (Alpha)' }],
    jobCategoryPkids: [1],
    jobCategories: [{ pkid: 1, description: '軟體工程師' }],
  };

  const request: CourseRequest = {
    pkid: 1,
    title: 'C# 入門',
    officialTitle: null,
    courseId: 'CS101',
    prodCourseId: 'P-CS101',
    friendlyUrl: 'csharp-intro',
    displayOrder: 10,
    partnerPkid: 1,
    courseGroupPkid: 1,
    publishStatusPkid: 2,
    scheduleOn: '2026-01-01',
    scheduleOff: '2036-01-01',
    hour: 12,
    listPrice: 5000,
    learningCredit: 1.5,
    material: null,
    objective: null,
    target: null,
    prerequisites: null,
    outline: null,
    towardCertOrExam: null,
    note: null,
    otherInfo: null,
    canRepeat: true,
    certificationPkids: [1],
    jobCategoryPkids: [1],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CourseService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('getAll() GETs /courses', () => {
    service.getAll().subscribe((rows) => expect(rows).toEqual([row]));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('GET');
    req.flush([row]);
  });

  it('query() POSTs the filter to /courses/query', () => {
    const filter = { keyword: 'cs', canRepeat: null, scheduleOnFrom: '2026-01-01' };
    service.query(filter).subscribe((rows) => expect(rows.length).toBe(1));
    const req = http.expectOne(`${base}/query`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(filter);
    req.flush([row]);
  });

  it('get() GETs /courses/{pkid}', () => {
    service.get(1).subscribe((r) => expect(r.courseId).toBe('CS101'));
    const req = http.expectOne(`${base}/1`);
    expect(req.request.method).toBe('GET');
    req.flush(row);
  });

  it('create() POSTs the request and returns the new pkid', () => {
    service.create({ ...request, pkid: 0 }).subscribe((res) => expect(res.pkid).toBe(5));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body.certificationPkids).toEqual([1]);
    req.flush({ pkid: 5 });
  });

  it('update() PUTs to /courses with pkid in the body', () => {
    service.update(request).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.pkid).toBe(1);
    req.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('delete() DELETEs /courses/{pkid}', () => {
    service.delete(3).subscribe();
    const req = http.expectOne(`${base}/3`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
  });
});
