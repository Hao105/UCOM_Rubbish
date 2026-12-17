# CMS — Project Conventions

## Stack & layout
- `src/CMS.API` — .NET 9, Dapper (no EF), Swashbuckle. Solution `src/CMS.sln`.
- `src/CMS.API.Tests` — xUnit + `WebApplicationFactory<Program>`; in-memory fakes, no DB, no Moq.
- `src/CMS.NG` — Angular 20 (standalone), PrimeNG 20. Karma/Jasmine.
- Tests: `cd src && dotnet test` · `cd src/CMS.NG && ng test --watch=false --browsers=ChromeHeadless`.

## Hard rules
- Secrets: the JWT key and `defaultPassword` come from SysConfig `appConfig` at runtime. Never hard-code.
- Never return `PasswordHash`, a password, or a hash in any response or Angular model.
- Global auth is on; `[AllowAnonymous]` only on `AuthController.Login`.
- Checkbox filters: unchecked = `null`, never `false`.
- FK delete blocked by SQL 547 → `409`.
- Every Insert / Update / Delete writes a `RowAudit` row via `IRowAuditWriter`, in the same transaction as the change.
- Every detail and form page shows `<app-row-audit-badge>` in its `.actions` header.
- Unexpected errors are handled only by `ExceptionHandlingMiddleware` (500, generic message). No per-controller try/catch.

## Working agreements
- Steps that say to check with the user before continuing (seams, ticket breakdowns, approvals) are gates. Ask the user and wait; do not proceed on a default.

## Reference (read when relevant)
- Auth, JWT, passwords, roles, profile, password reset, AppUser → `docs/auth.md`.
- Scaffolding a CRUD entity, lookups, n-n, DateOnly, frontend list/form → `docs/crud.md` (and the `/crud` skill in `.claude/skills/crud`).
- RowAudit details, badge, error handling and their known gaps → `docs/cross-cutting.md`.
- Spec first for any new entity: `spec/{sub-system}/{Table}.md`.

## Agent skills

### Issue tracker
GitHub Issues in `Hao105/UCOM_Rubbish`, managed with `gh`. See `docs/agents/issue-tracker.md`.

### Triage labels
Five canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, plus `spec` for feature spec issues. See `docs/agents/triage-labels.md`.

### Domain docs
Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
