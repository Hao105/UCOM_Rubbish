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
