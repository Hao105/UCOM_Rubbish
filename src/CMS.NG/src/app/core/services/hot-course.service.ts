import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { HotCourse, HotCourseQuery, HotCourseRequest } from '../models/hot-course.model';

@Injectable({ providedIn: 'root' })
export class HotCourseService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/hot-courses`;

  getAll(): Observable<HotCourse[]> {
    return this.http.get<HotCourse[]>(this.baseUrl);
  }

  query(query: HotCourseQuery): Observable<HotCourse[]> {
    return this.http.post<HotCourse[]>(`${this.baseUrl}/query`, query);
  }

  get(pkid: number): Observable<HotCourse> {
    return this.http.get<HotCourse>(`${this.baseUrl}/${pkid}`);
  }

  create(request: HotCourseRequest): Observable<{ pkid: number }> {
    return this.http.post<{ pkid: number }>(this.baseUrl, request);
  }

  /** pkid is taken from the body. */
  update(request: HotCourseRequest): Observable<void> {
    return this.http.put<void>(this.baseUrl, request);
  }

  delete(pkid: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${pkid}`);
  }
}
