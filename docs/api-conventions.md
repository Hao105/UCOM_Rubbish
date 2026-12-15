# API conventions (`src/CMS.API`)

## Files per entity `{X}`

- `Models/{X}.cs` (response, plus nav/lookup classes), `{X}Request.cs` (write DTO with DataAnnotations), `{X}Query.cs` (search DTO)
- `Repositories/I{X}Repository.cs` + `{X}Repository.cs`; register scoped in `Program.cs`
- `Controllers/{X}sController.cs`
- Tests: see `docs/testing.md`

## Routes

- `api/{kebab-plural}`: `app-roles`, `course-groups`, `featured-promo-items`. Single-word plurals stay as-is (`partners`).
- Standard set: `GET` (all), `POST /query` (filter), `GET /{id}`, `POST` (create), `PUT` (update, pkid in body), `DELETE /{id}`.
- Int ids: `{id:int}` where no sibling route conflicts. String PKs: plain `{id}`, and the frontend uses `encodeURIComponent`.

## Status codes

| Case | Result |
|------|--------|
| Not found (GET, PUT, DELETE) | `404` |
| Create | `201` via `CreatedAtAction`, body `{ pkid }` |
| Update / delete success | `204` |
| DataAnnotations failure | `400` (automatic from `[ApiController]`) |
| Unique key violation | `409 { message }`; catch `SqlException` 2601/2627 and throw a domain exception |
| Row still referenced (FK) | `409 { message }`; catch `SqlException` 547 (see `PartnerDeleteResult.InUse`) |

## Queries

- `POST /query` takes a Query DTO. Keyword search uses `LIKE` on each text column, with `EscapeLike` for `[ ] %` and `_`.
- Default sort: `ORDER BY DisplayOrder, pkid DESC` where a DisplayOrder exists.
- Derived filter ranges belong on the Query DTO as computed properties (e.g. `FeaturedPromoItemQuery.WeekStart` / `WeekEnd`), so the SQL and the fake share one definition.

## Lookups

- `GET /api/lookups/{plural}` in `LookupsController` + `ILookupRepository`. Returns slim `{ pkid, name | description }` items, ordered by DisplayOrder, pkid.
- Frontend: add a method to `core/services/lookup.service.ts`.

## Writes with child rows (n-n)

- Update = delete the child rows, then re-insert, on the same connection.
- Read child rows with a separate query on the same connection.

## Date and time types

- `DateOnlyTypeHandler` and `TimeOnlyTypeHandler` are registered in `Program.cs`; new date-like columns need no extra code.
- Use `DateOnly?` with `[Required]` when the field must be provided. A plain `DateOnly` defaults to 0001-01-01 and passes `[Required]`.
