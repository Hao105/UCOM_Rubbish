/** Reads the JWT payload (no signature check: the API validates tokens; this is for display and guards only). */
export function readTokenClaims(token: string): Record<string, unknown> {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** `role` claim: a string for one role, an array for several. */
export function rolesOf(token: string): string[] {
  const role = readTokenClaims(token)['role'];
  if (typeof role === 'string') return [role];
  return Array.isArray(role) ? role.filter((r): r is string => typeof r === 'string') : [];
}

export function isExpired(token: string, nowMs = Date.now()): boolean {
  const exp = readTokenClaims(token)['exp'];
  return typeof exp === 'number' && exp * 1000 <= nowMs;
}
