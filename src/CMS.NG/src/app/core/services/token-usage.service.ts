import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '@env/environment';
import { TokenUsageDailyRow, TokenUsageQuery } from '../models/token-usage.model';

@Injectable({ providedIn: 'root' })
export class TokenUsageService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/token-usage`;

  /** Admin only. Returns every daily row in the filtered range (no paging). */
  query(query: TokenUsageQuery): Observable<TokenUsageDailyRow[]> {
    return this.http.post<TokenUsageDailyRow[]>(`${this.baseUrl}/query`, query);
  }
}
