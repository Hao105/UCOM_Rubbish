# Build Spec for PublishStatus
- database schema: `.\database\admin.sql` (same table also defined in `course.sql` and `promotion.sql`)

---

## Summary

`PublishStatus` is a small code table of publishing states (草稿 / 已發布 / 已停止) used as a foreign key by `Course` and `Promotion2`. Rows are reference data maintained by admins; the PK is a hand-assigned `tinyint`, not an IDENTITY.

| Item | Detail |
|------|--------|
| Primary Key | `pkid` tinyint, **not IDENTITY** — caller supplies it on create (`byte`) |
| Foreign Keys | N/A |
| Required Fields | `pkid`, `Description`, `IsDraft`, `IsPublished`, `IsDiscontinued` |
| N-N Relationships | N/A |
| Primary-Foreign Links | `Course.PublishStatus_pkid` (course.sql), `Promotion2.PublishStatus_pkid` (promotion.sql) |
| Query Filters | keyword (Description); bool toggles IsDraft / IsPublished / IsDiscontinued |
| Default Sort | `pkid ASC` (DisplayOrder not present) |

---

## Localization

### Chinese Table Name

- PublishStatus: 發布狀態
- Description: 發布狀態代碼表（草稿、已發布、已停止等）

### Chinese Column Names

- pkid: 主代碼
- Description: 說明
- IsDraft: 草稿
- IsPublished: 已發布
- IsDiscontinued: 已停止

> Labels for the bit columns are inferred from their names; confirm before build.

---

## Required Fields

Required (NOT NULL): `pkid`, `Description`, `IsDraft`, `IsPublished`, `IsDiscontinued`

Optional (nullable): none

---

## Foreign Keys

N/A

---

## Foreign-Primary Links

Navigation from PublishStatus detail to child list pages:

- `Course` (course.sql, FK `Course.PublishStatus_pkid`)
  - Column header: 對應 課程
  - Button: `pi pi-list`, label 課程
  - Route: `/courses?publishStatusPkid={pkid}`
  - Note: the `/courses` route does not exist in this repo yet. Show the button only once that feature exists, or omit it in this build.
- `Promotion2` (promotion.sql, FK `Promotion2.PublishStatus_pkid`)
  - Button: `pi pi-list`, label 促銷活動
  - Route: `/promotions?publishStatusPkid={pkid}`
  - Same caveat as above.

---

## N-N Relationships

N/A

---

## Query Filters

`POST /api/publish-statuses/query` accepts:

- **keyword**: LIKE on `Description`.
- **Bool filters** (tri-state: null = no filter, true, false):
  - `IsDraft`
  - `IsPublished`
  - `IsDiscontinued`

No FK filters and no date filters.

---

## Lookup Endpoints Required

| Route | Status | Returns |
|-------|--------|---------|
| `GET /api/lookups/publish-statuses` | New | Slim list `{ pkid, description }` ordered by `pkid`, for use as the FK dropdown in Course / Promotion2 |

---

## API Endpoints

| Method | Route | Notes |
|--------|-------|-------|
| `GET` | `/api/publish-statuses` | List all, ordered by `pkid` |
| `POST` | `/api/publish-statuses/query` | Filtered query (body: `PublishStatusQuery`) |
| `GET` | `/api/publish-statuses/{id}` | Get by pkid (`byte`); 404 when missing |
| `POST` | `/api/publish-statuses` | Create; body includes `pkid`. 409 when pkid already exists |
| `PUT` | `/api/publish-statuses` | Update; pkid from body. pkid is not changed. 404 when missing |
| `DELETE` | `/api/publish-statuses/{id}` | Delete. 404 when missing. 409 when referenced by Course or Promotion2 (FK violation) |

Auth: no `[Authorize]` / `[AllowAnonymous]` exception. Follows the existing AppRole controller (none).

---

## Backend Notes

### Models

```csharp
// PublishStatus.cs — response
public class PublishStatus
{
    public byte Pkid { get; set; }
    public string Description { get; set; } = "";
    public bool IsDraft { get; set; }
    public bool IsPublished { get; set; }
    public bool IsDiscontinued { get; set; }
}

// PublishStatusRequest.cs — write DTO (pkid supplied by caller)
public class PublishStatusRequest
{
    [Required] public byte Pkid { get; set; }
    [Required, StringLength(50)] public string Description { get; set; } = "";
    public bool IsDraft { get; set; }
    public bool IsPublished { get; set; }
    public bool IsDiscontinued { get; set; }
}

// PublishStatusQuery.cs — search
public class PublishStatusQuery
{
    public string? Keyword { get; set; }
    public bool? IsDraft { get; set; }
    public bool? IsPublished { get; set; }
    public bool? IsDiscontinued { get; set; }
}
```

### SQL — SELECT

```sql
SELECT pkid, Description, IsDraft, IsPublished, IsDiscontinued
FROM PublishStatus
ORDER BY pkid
```

### SQL — INSERT

Writable: `pkid`, `Description`, `IsDraft`, `IsPublished`, `IsDiscontinued`.
No `SCOPE_IDENTITY` (PK is supplied). Pre-check `EXISTS` on pkid → 409.

### SQL — UPDATE

Writable: `Description`, `IsDraft`, `IsPublished`, `IsDiscontinued`. `pkid` is the WHERE key and is not changed.

### N-N Sync Pattern

N/A

### Special Column Notes

- `tinyint` PK maps to C# `byte`. Route `{id}` (no `:int` constraint). Dapper maps `tinyint` → `byte` directly; no type handler needed.
- Create must reject a duplicate pkid (409) rather than rely on the SQL error.
- Delete must catch the FK violation from `Course` / `Promotion2` and return 409 with a message.

---

## Frontend Notes

### Delete Confirmation Message

```
確定要刪除主代碼 <b>${item.pkid}</b>「${item.description}」？
```

### Session Storage Keys

| Key | Contents |
|-----|----------|
| `publish-status-list-filters` | Last query filter values |
| `publish-status-list-sort` | `{ sortField, sortOrder }` (default `pkid`, ASC) |
| `publish-status-list-page` | `{ first, rows }` |

Incoming query params: none.

### Lookup Binding in List

No FK columns in the list.

### Date Handling

N/A

### Special Form Behaviors

- `pkid` is editable only on **new** (it is the key). Read-only on edit, same as `roleId` on AppRole.
- Three bit columns rendered as `p-toggleswitch` (or `p-checkbox`).

### Sub-panels (edit mode only)

N/A

---

## Sidebar placement

Existing group **系統管理 Admin** (`app.ts`), add item:
- label: `發布狀態 PublishStatus`, icon `pi pi-flag`, route `/publish-statuses`

---

## Files to create / modify

| Layer | File | Action |
|-------|------|--------|
| API | `src/CMS.API/Models/PublishStatus.cs` | create |
| API | `src/CMS.API/Models/PublishStatusRequest.cs` | create |
| API | `src/CMS.API/Models/PublishStatusQuery.cs` | create |
| API | `src/CMS.API/Repositories/IPublishStatusRepository.cs` | create |
| API | `src/CMS.API/Repositories/PublishStatusRepository.cs` | create |
| API | `src/CMS.API/Controllers/PublishStatusesController.cs` | create |
| API | `src/CMS.API/Controllers/LookupsController.cs` | modify: add `publish-statuses` |
| API | `src/CMS.API/Repositories/LookupRepository.cs` | modify: add lookup method |
| API | `src/CMS.API/Program.cs` | modify: DI registration |
| API test | `src/CMS.API.Tests/PublishStatusesApiTests.cs` | create |
| API test | `src/CMS.API.Tests/FakePublishStatusRepository.cs` | create |
| NG | `src/CMS.NG/src/app/core/models/publish-status.model.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/publish-status.service.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/publish-status.service.spec.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/lookup.service.ts` | modify: add `publishStatuses()` |
| NG | `src/CMS.NG/src/app/features/publish-statuses/publish-status-list/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/publish-statuses/publish-status-detail/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/publish-statuses/publish-status-form/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/app.routes.ts` | modify: add routes |
| NG | `src/CMS.NG/src/app/app.ts` | modify: sidebar item |
