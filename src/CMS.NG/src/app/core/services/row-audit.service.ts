import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { RowAuditItem } from '../models/row-audit.model';

@Injectable({ providedIn: 'root' })
export class RowAuditService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/rowaudit`;

  /** Audit history of one record, newest first. */
  history(tableName: string, pkid: number): Observable<RowAuditItem[]> {
    const params = new HttpParams().set('tableName', tableName).set('pkid', pkid);
    return this.http.get<RowAuditItem[]>(this.url, { params });
  }
}
