# CMS — working notes

Full-stack CMS for course and promotion data. Reference files below are NOT loaded automatically: read the one that matches your task before editing that area.

## Stack and layout

| Path | What |
|------|------|
| `src/CMS.API` | .NET 9 Web API, Dapper, SQL Server (`.\SQLEXPRESS`, DB `CMS`), http://localhost:5000 |
| `src/CMS.API.Tests` | xUnit + `WebApplicationFactory`, in-memory fakes, no DB |
| `src/CMS.NG` | Angular 20 standalone + PrimeNG 20, http://localhost:4200, API base in `src/environments/environment.ts` |
| `database/*.sql` | Table schemas per sub-system (admin, auth, course, promotion); source of truth for columns |
| `spec/{sub-system}/` | Generated feature specs; `spec/custom/` holds hand-written ones |

Run and test commands: `src/README.md`.

## Always

- Dapper only, no EF. Repositories take `IDbConnectionFactory`; open with `using var conn = db.Create();`.
- `nchar` columns: `RTRIM()` in every SELECT.
- Dates: API sends and receives `yyyy-MM-dd` (`DateOnly`). Frontend converts with `core/utils/date.util.ts` (`toIso` / `parseIso`). Never `toISOString()` (UTC shifts the day for UTC+8).
- `AppUser.PasswordHash` never appears in requests, responses or Angular models. It is set only on create, via `DefaultPassword.HashFromConfig`.
- Write DTOs are `{Table}Request`; `pkid` is ignored on create and required on update. PUT takes pkid from the body.
- UI labels are Chinese with the English table name, e.g. `合作廠商 Partner`. API error messages are Chinese.
- Don't commit unless asked.

## Reference files (read when the task touches the area)

- `docs/api-conventions.md`: before editing `src/CMS.API` (routes, status codes, lookups, n-n, errors).
- `docs/ui-conventions.md`: before editing `src/CMS.NG` features (list/form pages, session storage, PrimeNG, sidebar, routes).
- `docs/testing.md`: before adding or changing tests, or when `dotnet test` / `ng test` fails.
- `spec/code-gen.convention.md`: before scaffolding a new entity with `/crud`.
- `spec/feature-spec.template.md`: when writing a feature spec.
