# CMS — Project Conventions

## Stack & layout
- `src/CMS.API` — .NET 9, Dapper (no EF), Swashbuckle. Solution: `src/CMS.sln`.
- `src/CMS.API.Tests` — xUnit + `WebApplicationFactory<Program>`; replace repositories with in-memory fakes (no DB).
- `src/CMS.NG` — Angular 20 (standalone), PrimeNG 20. Karma/Jasmine tests.
- Tests: `cd src && dotnet test` · `cd src/CMS.NG && ng test --watch=false --browsers=ChromeHeadless`.

## Auth
- Login: `POST /api/Auth/login` `{ userId, password }` → `{ userId, userName, accessToken }`. Failures → `401 { message: "invalid credentials" }` (never say which check failed).
- `AppUser.UserId` matches exactly (ordinal re-check in C#; SQL collation is case-insensitive). `IsActive = 1` required.
- `AppUser.PasswordHash` = uppercase hex SHA256 of the UTF-8 password (`Services/PasswordHasher.cs`).
- JWT signing key: `SysConfig` row `configKey = 'appConfig'`, JSON property `symmetricSecurityKey`. Read at runtime via `IAppConfigProvider`; never hard-code.
- Token: HS256, lifetime 24 h. Claims: `sub`, `userId`, `userName`, one `role` per `AppUserRole.RoleId` (names in `AuthClaims`).
- Never return `PasswordHash` or any password/hash in a response or to the client.
- Global auth: `FallbackPolicy` = authenticated user. Opt out only with `[AllowAnonymous]` (AuthController only).
- JWT validation: `OnMessageReceived` reads the `Authorization` header itself (the handler sets `ctx.Token` only after the event) and validates with the SysConfig key (`JwtValidation.ParametersFor`).
- Angular: profile in **sessionStorage** (`cms.auth.profile`) via `AuthService`; `authInterceptor` adds the Bearer header and on 401 (not for `/Auth/login`) clears the session and goes to `/login`; `authGuard` protects all app routes; roles come from the token's `role` claims (`token.utils.ts`).
- Frontend tests: `TestBed` needs `provideHttpClient()` + `provideHttpClientTesting()` when `AuthService` is injected; use `signIn(roles)` from `auth.test-helpers.ts`.
- Profile: `PUT /api/Auth/profile` `{ userName }` updates only the JWT's `userId` (body `userId` ignored); UserName trimmed, required. `[AllowAnonymous]` sits on `Login` only, never on the class.
- Change password: `POST /api/Auth/change-password` `{ currentPassword, newPassword, confirmNewPassword }` for the JWT user. Check order: current password → policy → confirm match. Policy: `PasswordPolicy.cs`, mirrored in `password-policy.ts` (keep both in sync). Success sets `PasswordHash` and `PasswordUpdatedTime = DateTime.Now`, returns 204.

## CRUD scaffolding (/crud skill, lab03)
- Skill: `.claude/skills/crud`. Spec first: `spec/{sub-system}/{Table}.md`, then build. Existing AppRole code is the reference pattern.
- Backend: `api/{kebab-plural}`; list/query/get/create/update/delete; Dapper; fakes in tests (no Moq).
- FK dropdowns: `GET api/lookups/{kebab-plural}` returns `LookupItem { pkid, label }`.
- Delete blocked by FK (SQL 547) → `409`.
- Tinyint/smallint pkids are read as `int`; a pkid without IDENTITY (PublishStatus) is supplied by the caller.
- Checkbox filters: unchecked = no filter (`null`), never `false`.
- Not implemented (deviation): RowAudit writer and row-audit badge (no RowAudit convention in this repo).
