import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { UserLookup } from '../models/app-role.model';
import { LookupItem } from '../models/lookup.model';
import { CourseLookup } from '../models/hot-course.model';
import { TrainingCenterLookup } from '../models/featured-promo-item.model';

@Injectable({ providedIn: 'root' })
export class LookupService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/lookups`;

  appUsers(): Observable<UserLookup[]> {
    return this.http.get<UserLookup[]>(`${this.baseUrl}/app-users`);
  }

  publishStatuses(): Observable<LookupItem[]> {
    return this.http.get<LookupItem[]>(`${this.baseUrl}/publish-statuses`);
  }

  partners(): Observable<LookupItem[]> {
    return this.http.get<LookupItem[]>(`${this.baseUrl}/partners`);
  }

  courseGroups(): Observable<LookupItem[]> {
    return this.http.get<LookupItem[]>(`${this.baseUrl}/course-groups`);
  }

  jobCategories(): Observable<LookupItem[]> {
    return this.http.get<LookupItem[]>(`${this.baseUrl}/job-categories`);
  }

  /** All courses, label = CourseId + ' ' + Title, ordered by CourseId (~1,100 rows). */
  courses(): Observable<CourseLookup[]> {
    return this.http.get<CourseLookup[]>(`${this.baseUrl}/courses`);
  }

  trainingCenters(): Observable<TrainingCenterLookup[]> {
    return this.http.get<TrainingCenterLookup[]>(`${this.baseUrl}/training-centers`);
  }
}
