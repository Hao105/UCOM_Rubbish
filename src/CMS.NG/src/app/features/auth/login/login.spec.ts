import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import { Login } from './login';
import { AuthService } from '../../../core/auth/auth.service';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let component: Login;
  let auth: jasmine.SpyObj<AuthService>;
  let router: Router;

  beforeEach(async () => {
    sessionStorage.clear();
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['login']);
    Object.assign(auth, { passwordChangePending: signal(false) });
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideNoopAnimations(), { provide: AuthService, useValue: auth }],
    }).compileComponents();
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    fixture = TestBed.createComponent(Login);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => sessionStorage.clear());

  it('logs in with the entered credentials and navigates home on success', () => {
    auth.login.and.returnValue(of({ userId: 'alice', userName: 'Alice', accessToken: 't' }));
    component.userId = ' alice ';
    component.password = 'pw';

    component.submit();

    expect(auth.login).toHaveBeenCalledWith('alice', 'pw');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('shows a generic message for a 401 and stays on the page', () => {
    auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
    component.userId = 'alice';
    component.password = 'wrong';

    component.submit();
    fixture.detectChanges();

    expect(component.error()).toBe('帳號或密碼不正確');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('帳號或密碼不正確');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('does not call the API when a field is empty', () => {
    component.userId = '  ';
    component.password = 'pw';

    component.submit();

    expect(auth.login).not.toHaveBeenCalled();
    expect(component.error()).toBe('請輸入帳號與密碼');
  });
});
