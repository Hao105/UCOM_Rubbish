import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { UserLookup } from '../models/app-role.model';
import { RoleLookup } from '../models/app-user.model';
import { PublishStatusLookup } from '../models/publish-status.model';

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
}
