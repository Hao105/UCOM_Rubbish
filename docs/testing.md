# Testing

## Backend (`src/CMS.API.Tests`, xUnit)

- Test class per entity: `{X}sApiTests`, using `WebApplicationFactory<Program>`.
- Swap the repository for a fake in the test host:
  `b.ConfigureServices(s => s.Replace(ServiceDescriptor.Scoped<IXRepository>(_ => _repo)))`.
- The fake `Fake{X}Repository` mirrors the SQL: same filters, same ORDER BY, same unique and FK rules, and the same exceptions the real repository throws.
- Cover: list/filter, get found and not found, create `201`, update `204`/`404`, delete, each `400` validation rule, and each `409` case.
- Use `[Theory]` + `[InlineData]` for boundary values (e.g. slot 0 and 4).

### File lock when the API is running

If `dotnet test` fails with `MSB3027 ... CMS.API.dll ... being used by another process`, a `CMS.API` process is running. Either stop that process yourself, or build the tests into a separate folder:

```powershell
cd src\CMS.API.Tests
dotnet test -p:UseAppHost=false -p:OutputPath=C:/dev/cms/.testbuild/
Remove-Item -Recurse C:\dev\cms\.testbuild   # cleanup afterwards
```

Don't kill a process you didn't start.

## Frontend (`src/CMS.NG`, Karma + Jasmine)

- Service spec: `provideHttpClient()` + `provideHttpClientTesting()`; assert method, URL and body with `HttpTestingController`; call `http.verify()` in `afterEach`.
- Component spec: `provideRouter([])`, `provideNoopAnimations()`, `MessageService`, and the service as `jasmine.createSpyObj`.
- Clear `sessionStorage` in `beforeEach` and `afterEach`. Seed a saved filter when the test depends on a date.
- To test delete: `spyOn(confirm, 'confirm').and.callFake(c => { c.accept?.(); return confirm; })`.
- Run: `cd src\CMS.NG; ng test --watch=false --browsers=ChromeHeadless`

## Red-first evidence

- Any implementation report for a ticket must include two test runs: the output of the new test run before the implementation, showing it fail, and the output of the same run after the implementation, showing it pass.

## Database scripts

- `tools/db-check/Check-UsageSchema.ps1` runs `database/admin.sql` (RowAudit) and `database/usage.sql` on a throwaway LocalDB database, runs `usage.sql` again to check it is idempotent, and drops the database. It never touches any other database. See `tools/db-check/README.md`.
