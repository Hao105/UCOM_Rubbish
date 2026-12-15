import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { environment } from '@env/environment';
import { LookupService } from './lookup.service';

describe('LookupService', () => {
  it('appUsers() GETs /lookups/app-users', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const service = TestBed.inject(LookupService);
    const http = TestBed.inject(HttpTestingController);

    service.appUsers().subscribe((users) => expect(users[0].userId).toBe('helen'));
    const req = http.expectOne(`${environment.apiUrl}/lookups/app-users`);
    expect(req.request.method).toBe('GET');
    req.flush([{ userId: 'helen', userName: 'Helen' }]);
    http.verify();
  });
});
