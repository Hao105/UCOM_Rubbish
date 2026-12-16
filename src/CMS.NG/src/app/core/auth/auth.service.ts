import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '@env/environment';
import { AuthProfile, ProfileResponse } from './auth.model';
import { isExpired, rolesOf } from './token.utils';

export const AUTH_STORAGE_KEY = 'cms.auth.profile';

/** Signed-in profile lives in SESSION storage (not local storage). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/Auth`;

  readonly profile = signal<AuthProfile | null>(readStoredProfile());
  readonly isAuthenticated = computed(() => this.profile() !== null);
  /** Roles come from the token's `role` claims; no extra API call. */
  readonly roles = computed(() => {
    const p = this.profile();
    return p ? rolesOf(p.accessToken) : [];
  });

  login(userId: string, password: string): Observable<AuthProfile> {
    return this.http
      .post<AuthProfile>(`${this.baseUrl}/login`, { userId, password })
      .pipe(tap((profile) => this.save(profile)));
  }

  /** Changes the signed-in user's UserName; the shell and session storage follow the saved value. */
  updateProfile(userName: string): Observable<ProfileResponse> {
    return this.http.put<ProfileResponse>(`${this.baseUrl}/profile`, { userName }).pipe(
      tap((saved) => {
        const current = this.profile();
        if (current) this.save({ ...current, userName: saved.userName });
      }),
    );
  }

  /** Changes the signed-in user's password. Plain passwords go out once; no hash ever comes back. */
  changePassword(currentPassword: string, newPassword: string, confirmNewPassword: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/change-password`, {
      currentPassword,
      newPassword,
      confirmNewPassword,
    });
  }

  /** Admin only: resets another user to the system default password. Only the UserId is sent; nothing comes back. */
  resetPassword(userId: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/reset-password`, { userId });
  }

  /** Clears the stored profile (logout, 401, expired token). */
  logout(): void {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    this.profile.set(null);
  }

  /** Access token, or null when signed out. An expired token is dropped. */
  getToken(): string | null {
    const p = this.profile();
    if (!p) return null;
    if (isExpired(p.accessToken)) {
      this.logout();
      return null;
    }
    return p.accessToken;
  }

  private save(profile: AuthProfile): void {
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
    this.profile.set(profile);
  }
}

function readStoredProfile(): AuthProfile | null {
  const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthProfile;
    return parsed.accessToken ? parsed : null;
  } catch {
    return null;
  }
}
