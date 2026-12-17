import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { MenuItem, MenuItemRequest } from '../models/menu-item.model';

@Injectable({ providedIn: 'root' })
export class MenuItemService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/menu-items`;

  getAll(): Observable<MenuItem[]> {
    return this.http.get<MenuItem[]>(this.baseUrl);
  }

  get(pkid: number): Observable<MenuItem> {
    return this.http.get<MenuItem>(`${this.baseUrl}/${pkid}`);
  }

  create(request: MenuItemRequest): Observable<{ pkid: number }> {
    return this.http.post<{ pkid: number }>(this.baseUrl, request);
  }

  update(request: MenuItemRequest): Observable<void> {
    return this.http.put<void>(`${this.baseUrl}/${request.pkid}`, request);
  }

  delete(pkid: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${pkid}`);
  }
}
