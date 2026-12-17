# Auth conventions (backend + Angular)

## Backend
- Login: `POST /api/Auth/login` `{ userId, password }` → `{ userId, userName, mustChangePassword, accessToken }`. Failure → `401 { message: "invalid credentials" }`; never say which check failed.
- Default password: if the password matches `defaultPassword`, login still returns 200 but `mustChangePassword: true` and a restricted token (`pwd_change_required = "true"`, 15 min, no `role` claims). The global `NoPendingPasswordChangeRequirement` (in `DefaultPolicy` and `FallbackPolicy`) returns 403 for that token everywhere except endpoints marked `[AllowPendingPasswordChange]` (only change-password). Detection is at login, so an Admin reset takes effect at the next login; an already-issued normal token stays valid until it expires (24 h). See `spec/custom/MustChangePassword/MustChangePassword.spec.md`.
- `AppUser.UserId` matches exactly (ordinal re-check in C#; SQL collation is case-insensitive). `IsActive = 1` required.
- `AppUser.PasswordHash` = uppercase hex SHA256 of the UTF-8 password (`Services/PasswordHasher.cs`).
- JWT key: SysConfig `configKey = 'appConfig'`, JSON property `symmetricSecurityKey`, read at runtime via `IAppConfigProvider`. Never hard-code. The same JSON gives `defaultPassword` (`AppConfig.DefaultPasswordHash()`).
- Token: HS256, 24 h. Claims: `sub`, `userId`, `userName`, one `role` per `AppUserRole.RoleId` (names in `AuthClaims`).
- Global auth: `FallbackPolicy` = authenticated user. `[AllowAnonymous]` on `Login` only, never on the class.
- JWT validation: `OnMessageReceived` reads the `Authorization` header itself (`ctx.Token` is null at that point) and validates with the SysConfig key (`JwtValidation.ParametersFor`).
- Never return `PasswordHash` or any password/hash in a response.

| Endpoint | Who | Behaviour |
|---|---|---|
| `PUT api/Auth/profile` `{ userName }` | any signed-in user | updates the JWT's `userId` only (body `userId` ignored); trimmed, required |
| `POST api/Auth/change-password` `{ currentPassword, newPassword, confirmNewPassword }` | any signed-in user, including a pending password change | order: current → policy (`PasswordPolicy.cs`) → confirm match → not the current password → not the default password; sets hash + `PasswordUpdatedTime = DateTime.Now`; 200 with a normal `LoginResponse` (new token) |
| `POST api/Auth/reset-password` `{ userId }` | **Admin** (`[Authorize(Roles = "Admin")]`) | hash = SHA256(defaultPassword); `PasswordUpdatedTime = now`; 204 / 404; 403 for others |
| `api/app-users/*` | **Admin** (class-level) | AppUser CRUD; create stores SHA256(defaultPassword); update never writes the hash |

- Password policy is mirrored: `PasswordPolicy.cs` ↔ `password-policy.ts`. Keep both in sync.

## Angular
- Profile in **sessionStorage** (`cms.auth.profile`) via `AuthService`.
- `authInterceptor` adds the Bearer header; on 401 (not for `/Auth/login`) it clears the session and goes to `/login`.
- `authGuard` protects all app routes. Roles come from the token's `role` claims (`token.utils.ts`).
- Admin-only UI: check `auth.roles().includes('Admin')` and hide; the backend is the real gate.
- Specs that inject `AuthService` need `provideHttpClient()` + `provideHttpClientTesting()`; use `signIn(roles)` from `auth.test-helpers.ts`.
- The client never sends or receives a password or hash except in the password-change body it sends itself.

## Tests
- Backend: `TestAuth.LoginAsync` + `UseBearer(token)`. Fakes: `FakeAuthRepository` (alice = Admin, carol = active with no roles, bob = inactive). Share one fake instance when login and the action must see the same state.
