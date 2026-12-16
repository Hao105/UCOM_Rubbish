import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { RowAuditService } from './row-audit.service';

describe('RowAuditService', () => {
  it('requests GET /rowaudit with tableName and pkid query params', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(RowAuditService);
    const backend = TestBed.inject(HttpTestingController);

    service.history('Course', 123).subscribe();

    const req = backend.expectOne((r) => r.url === `${environment.apiUrl}/rowaudit`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('tableName')).toBe('Course');
    expect(req.request.params.get('pkid')).toBe('123');
    req.flush([]);
    backend.verify();
  });
});
