import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { MenuNode } from '../models/menu.model';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private readonly http = inject(HttpClient);

  /** The sidebar tree the signed-in user may see. */
  me(): Observable<MenuNode[]> {
    return this.http.get<MenuNode[]>(`${environment.apiUrl}/menu/me`);
  }
}
