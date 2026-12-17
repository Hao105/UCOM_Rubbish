# CRUD scaffolding conventions (/crud skill, lab03)

Skill: `.claude/skills/crud`. Spec first: `spec/{sub-system}/{Table}.md`, then build. `AppRole` is the reference pattern.

## Backend
- Route `api/{kebab-plural}`: GET all · POST `query` · GET `{id}` · POST create (201) · PUT update (key in body; 204/404) · DELETE `{id}` (204/404).
- Dapper only (no EF). Tests use in-memory fakes (no Moq, no DB).
- Lookups: `GET api/lookups/{kebab-plural}` returns `LookupItem { pkid, label }` (or `UserLookup` for users).
- Errors: FK delete (SQL 547) → `409`. Duplicate key (SQL 2627/2601) → `409`. Bad FK on write (547) → `400`.
- Keys:
  - Tinyint/smallint pkids are read as `int`.
  - A pkid without IDENTITY (PublishStatus) is supplied by the caller.
  - A string PK (AppUser `UserId`) is the route `{id}` with no `:int` constraint; the Angular service calls `encodeURIComponent`.
- `DateOnly` columns use `DateOnlyTypeHandler` (registered in `Program.cs`); API sends `yyyy-MM-dd`.
- n-n (e.g. `CourseJobCategories`): one transaction. Create: insert parent, insert junction rows. Update: update parent, delete junction rows, reinsert the request's set. Delete: delete junction rows, then parent. Read the set on GET {id} only.
- Multi-field filters: keyword is `LIKE` with `[`, `%`, `_` escaped.
- Admin-only features: `[Authorize(Roles = "Admin")]` on the controller or action.

## Frontend
- Files: `features/{plural}/{entity}-list|detail|form/`, `core/models/`, `core/services/` (+ spec).
- List: session keys `{entity}-list-filters`. Filter drawer `p-drawer`. `p-select` in drawer uses `appendTo="body"`.
- Checkbox filters: unchecked is `null`, never `false` (both the Angular `search()` and the backend).
- Form: reactive forms. `p-datepicker` ↔ ISO string via `core/utils/date-only.ts`. Multi-select for n-n: `[maxSelectedLabels]="9999"`.
- Sidebar is DB-driven (`/api/menu/me`); do not edit `app.ts`. Add the new page in the Menu editor (`/menu-items`: group → leaf with `Route`), then grant it to roles in Menu authorization (`/menu-authorization`). To script it for a deployment, write a separate one-off SQL script. Do not add it to `database/menu.sql`: that seed only runs while `MenuItem` is empty.
- Routes: `new` before `:id`.
- Form-spec routing: `provideRouter([{ path: '**', children: [] }])` so post-save navigation doesn't log errors.

## Deviations from the skill (accepted in this repo)
- RowAudit logging and the row-audit badge are required here (see `docs/cross-cutting.md`).
- Tests use fakes, not Moq. Route names are kebab-plural.
- Child tables of Course (CourseFAQ, CourseRelatedLink, …) are out of scope; deleting a parent that they reference returns 409.
- Fakes cannot raise `SqlException`, so 547/2627 paths are not unit-tested.
