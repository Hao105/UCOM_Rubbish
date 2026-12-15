import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { UserLookup } from '../models/app-role.model';
import { RoleLookup } from '../models/app-user.model';
import { PublishStatusLookup } from '../models/publish-status.model';
import { PartnerLookup } from '../models/partner.model';
import { TrainingCenterLookup } from '../models/featured-promo-item.model';
import { CourseGroupLookup } from '../models/course-group.model';
import { CertificationLookup, JobCategoryLookup } from '../models/course.model';
import { CourseLookup } from '../models/hot-course.model';

@Injectable({ providedIn: 'root' })
export class LookupService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/lookups`;

  appUsers(): Observable<UserLookup[]> {
    return this.http.get<UserLookup[]>(`${this.baseUrl}/app-users`);
  }

  appRoles(): Observable<RoleLookup[]> {
    return this.http.get<RoleLookup[]>(`${this.baseUrl}/app-roles`);
  }

  publishStatuses(): Observable<PublishStatusLookup[]> {
    return this.http.get<PublishStatusLookup[]>(`${this.baseUrl}/publish-statuses`);
  }

  partners(): Observable<PartnerLookup[]> {
    return this.http.get<PartnerLookup[]>(`${this.baseUrl}/partners`);
  }

  courseGroups(): Observable<CourseGroupLookup[]> {
    return this.http.get<CourseGroupLookup[]>(`${this.baseUrl}/course-groups`);
  }

  /** All courses, label = CourseId + ' ' + Title, ordered by CourseId (~1,100 rows). */
  courses(): Observable<CourseLookup[]> {
    return this.http.get<CourseLookup[]>(`${this.baseUrl}/courses`);
  }

  certifications(): Observable<CertificationLookup[]> {
    return this.http.get<CertificationLookup[]>(`${this.baseUrl}/certifications`);
  }

  jobCategories(): Observable<JobCategoryLookup[]> {
    return this.http.get<JobCategoryLookup[]>(`${this.baseUrl}/job-categories`);
  }

  trainingCenters(): Observable<TrainingCenterLookup[]> {
    return this.http.get<TrainingCenterLookup[]>(`${this.baseUrl}/training-centers`);
  }
}
