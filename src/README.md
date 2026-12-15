# CMS

| Project | Stack | Port |
|---------|-------|------|
| `CMS.API` | .NET 9 Web API, Dapper, Swashbuckle 7.2.0 | http://localhost:5000 (Swagger: `/swagger`) |
| `CMS.API.Tests` | xUnit + `WebApplicationFactory` (in-memory repository, no DB needed) | – |
| `CMS.NG` | Angular 20 (standalone), PrimeNG 20 | http://localhost:4200 |

## Run

```powershell
# API (needs the CMS database on .\SQLEXPRESS)
cd src\CMS.API;  dotnet run --launch-profile http

# Frontend
cd src\CMS.NG;   npm start
```

The API URL comes from `src/environments/environment*.ts` (imported as `@env/environment`); there is no dev proxy.
CORS allows any `localhost` / loopback origin.

## Test

```powershell
cd src;          dotnet test
cd src\CMS.NG;   ng test            # Karma + Jasmine (add --watch=false --browsers=ChromeHeadless for CI)
```

## Features

### AppRole (角色) — 系統管理 Admin › 角色 AppRole

| Method | Route | |
|--------|-------|--|
| GET | `/api/app-roles` | All roles (with `userCount`) |
| POST | `/api/app-roles/query` | Filter: `keyword` (RoleId/RoleName/Description), `permissionLevelFrom/To` |
| GET | `/api/app-roles/{pkid}` | One role, with its users |
| POST | `/api/app-roles` | Create; `409` if `roleId` exists |
| PUT | `/api/app-roles` | Update (pkid in body); `roleId` is the table PK and is not changed |
| DELETE | `/api/app-roles/{pkid}` | Delete (removes its `AppUserRole` rows first) |
| GET | `/api/lookups/app-users` | User options for the role's user multiselect |

User assignment (`AppUserRole`) is saved delete-then-reinsert on update.
