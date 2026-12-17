# UI conventions (`src/CMS.NG`)

## Structure

- Feature folder: `app/features/{plural}/{kebab}-list/`, `-form/`, optionally `-detail/`. Each has `.ts`, `.html`, `.scss`, `.spec.ts`.
- Service: `core/services/{kebab}.service.ts`, with `baseUrl = ${environment.apiUrl}/{plural}`.
- Model: `core/models/{kebab}.model.ts` with the response, request, query and lookup interfaces.
- Components are standalone, use `inject()`, `input()` and signals, and `@if` / `@for` control flow.

## Routes and sidebar

- Add lazy routes in `app.routes.ts` with `loadComponent`. Order: `new` before `:id`, and `:id/edit` after both.
- Sidebar: rendered by `app.ts` from `GET /api/menu/me`; nothing is hard-coded. Add an entry through the Menu editor and Menu authorization pages (see `docs/crud.md`).

## List pages

- `p-table` with `pSortableColumn`; icon buttons with `pTooltip` and `aria-label`.
- Filters in a `p-drawer` on the right.
- Session storage keys: `{table}-list-filters`, `{table}-list-sort`, `{table}-list-page`. Export the constants so specs can use them.
- Delete: `ConfirmationService` dialog. Message includes pkid and name, escaped with `escapeHtml`. On error, say the row may be in use.

## Forms

- Reactive forms with `fb.nonNullable.group`. Nullable fields use `[null as T | null, ...]`.
- Parallel lookups with `forkJoin` in `ngOnInit`.
- `isInvalid(name)` = invalid and (touched or dirty). Call `markAllAsTouched()` before returning on invalid submit.
- On save, a `409` shows the server message and stays on the form.

## PrimeNG widgets

- `p-select` inside a drawer or dialog: `appendTo="body"`. Add `[filter]="true"` for 10+ options, and `[virtualScroll]="true" [virtualScrollItemSize]="43"` for 100+.
- `p-multiselect` for n-n: `[maxSelectedLabels]="9999"`; wrap chips with `::ng-deep`.
- `p-datepicker`: `dateFormat="yy-mm-dd"` for dates, `[timeOnly]="true"` for time columns.

## Shared styles

- Global classes used by pages: `page-header`, `subtitle`, `actions`, `card`, `field`, `required`, `error`. Per-page `.scss` covers the rest.
