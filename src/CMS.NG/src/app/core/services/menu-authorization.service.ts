import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { MenuAuthorization, MenuAuthorizationRequest } from '../models/menu-authorization.model';

@Injectable({ providedIn: 'root' })
export class MenuAuthorizationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/menu-authorization`;

  get(roleId: string): Observable<MenuAuthorization> {
    return this.http.get<MenuAuthorization>(`${this.baseUrl}/${encodeURIComponent(roleId)}`);
  }

  save(roleId: string, menuItemIds: number[]): Observable<void> {
    const body: MenuAuthorizationRequest = { menuItemIds };
    return this.http.put<void>(`${this.baseUrl}/${encodeURIComponent(roleId)}`, body);
  }
}
