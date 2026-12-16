import { provideRowAuditStub } from '../../../shared/row-audit-badge/row-audit-badge.test-helpers';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { AppUserDetail } from './app-user-detail';
import { AppUserService } from '../../../core/services/app-user.service';

describe('AppUserDetail', () => {
  it('shows the user and never a password field', async () => {
    const service = jasmine.createSpyObj<AppUserService>('AppUserService', ['get']);
    service.get.and.returnValue(of({ pkid: 1, userId: 'alice', userName: 'Alice', isActive: true, passwordUpdatedTime: null }));
    await TestBed.configureTestingModule({
      imports: [AppUserDetail],
      providers: [
        provideRowAuditStub(),provideRouter([]), provideNoopAnimations(), { provide: AppUserService, useValue: service }],
    }).compileComponents();
    const fixture: ComponentFixture<AppUserDetail> = TestBed.createComponent(AppUserDetail);
    fixture.componentRef.setInput('id', 'alice');
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledWith('alice');
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Alice');
    expect(text.toLowerCase()).not.toContain('hash');
  });
});
