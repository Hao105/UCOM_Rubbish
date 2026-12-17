import { AUTH_STORAGE_KEY } from './auth.service';
import { AuthProfile } from './auth.model';

/** Builds an unsigned JWT-shaped token with the given payload (the client never verifies signatures). */
export function makeToken(claims: Record<string, unknown>): string {
  const enc = (o: object) =>
    btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc(claims)}.signature`;
}

/** Writes the restricted token a user gets after signing in with the default password (no roles). */
export function signInPendingPasswordChange(): AuthProfile {
  const exp = Math.floor(Date.now() / 1000) + 15 * 60;
  const profile: AuthProfile = {
    userId: 'carol',
    userName: 'Carol',
    accessToken: makeToken({ userId: 'carol', pwd_change_required: 'true', exp }),
  };
  sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
  return profile;
}

/** Writes a signed-in profile to session storage, with the given roles and expiry (default: +24h). */
export function signIn(
  roles: string[],
  options: { userName?: string; expiresAtSeconds?: number } = {},
): AuthProfile {
  const exp = options.expiresAtSeconds ?? Math.floor(Date.now() / 1000) + 24 * 3600;
  const profile: AuthProfile = {
    userId: 'alice',
    userName: options.userName ?? 'Alice',
    accessToken: makeToken({ userId: 'alice', role: roles, exp }),
  };
  sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(profile));
  return profile;
}
