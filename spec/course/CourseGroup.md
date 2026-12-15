# Build Spec for CourseGroup
- database schema: `.\database\course.sql` (also defined in `promotion.sql`, same columns)

---

## Summary

`CourseGroup` (課程群組) is a small code table that groups courses. `Course.CourseGroup_pkid` (nullable) and `PartnerCourseGroup.CourseGroup_pkid` (required) reference it.

**Risk:** the FK from `Course` is `ON DELETE CASCADE`. Deleting a group in the database would silently delete its courses. The delete endpoint must block the delete when any course references the group (see Delete Guard).

| Item | Detail |
|------|--------|
| Primary Key | `pkid` smallint IDENTITY |
| Foreign Keys | None |
| Required Fields | `Description` |
| N-N Relationships | N/A. `PartnerCourseGroup` (Partner ↔ CourseGroup) has its own pkid, `DisplayOrder` and `Description`, so it is a child entity (see Primary-Foreign Links) |
| Primary-Foreign Links | `Course.CourseGroup_pkid` (cascade), `PartnerCourseGroup.CourseGroup_pkid` |
| Query Filters | keyword (Description) |
| Default Sort | `pkid ASC` (no DisplayOrder column) |

---

## Localization

### Chinese Table Name

- CourseGroup: 課程群組
- Description: 課程群組代碼表

### Chinese Column Names

- pkid: 主代碼
- Description: 群組名稱

> `Description` → 群組名稱 is inferred. Confirm before build.

---

## Required Fields

Required (NOT NULL): `Description`

Optional (nullable): none

---

## Foreign Keys

N/A. `CourseGroup` has no foreign key columns.

---

## Foreign-Primary Links

N/A. `CourseGroup` has no foreign key columns.

---

## Primary-Foreign Links

| Child table | FK column | Column header (zh-TW) | Button | Route target | Query param | Status |
|-------------|-----------|-----------------------|--------|--------------|-------------|--------|
| `Course` | `CourseGroup_pkid` | 課程 | `pi pi-list` | `/courses?courseGroupPkid={pkid}` | `courseGroupPkid` | Deferred. `/courses` is specced but not built |
| `PartnerCourseGroup` | `CourseGroup_pkid` | 廠商對應 | `pi pi-list` | `/partner-course-groups?courseGroupPkid={pkid}` | `courseGroupPkid` | Deferred. No CRUD yet |

Leave the buttons out until those list pages exist.

---

## N-N Relationships

N/A. `PartnerCourseGroup` is covered under Primary-Foreign Links.

---

## Query Filters

`POST /api/course-groups/query` accepts:

- **keyword**: LIKE on `Description`.

No FK filters, bool filters or date filters.

---

## Lookup Endpoints Required

| Route | Status | Returns |
|-------|--------|---------|
| `GET /api/lookups/course-groups` | New (built with this entity; the Course spec also needs it) | `{ pkid, description }` ordered by `pkid` |

---

## API Endpoints

| Method | Route | Notes |
|--------|-------|-------|
| `GET` | `/api/course-groups` | List all, ordered by `pkid` |
| `POST` | `/api/course-groups/query` | Filtered query (body: `CourseGroupQuery`) |
| `GET` | `/api/course-groups/{id}` | Get by pkid (`short`). 404 if missing |
| `POST` | `/api/course-groups` | Create. pkid from IDENTITY. Returns 201 with `{ pkid }` |
| `PUT` | `/api/course-groups` | Update, pkid from body. 404 if missing |
| `DELETE` | `/api/course-groups/{id}` | See Delete Guard |

### Delete Guard

Before deleting:
1. If any `Course` row has `CourseGroup_pkid = @pkid`, return **409** with the message "此課程群組仍有課程使用，無法刪除". Do not run the DELETE. This prevents the cascade.
2. If the DELETE fails with SQL 547 (from `PartnerCourseGroup`), return 409 with the message "此課程群組已被廠商對應使用，無法刪除".
3. If no row matches, return 404.

Auth: none (matches the other controllers).

---

## Backend Notes

### Models

```csharp
// CourseGroup.cs — response
public class CourseGroup
{
    public short Pkid { get; set; }
    public string Description { get; set; } = "";
}

// CourseGroupLookup.cs — slim, for FK dropdowns
public class CourseGroupLookup
{
    public short Pkid { get; set; }
    public string Description { get; set; } = "";
}

// CourseGroupRequest.cs — write DTO (pkid ignored on create, required on update)
public class CourseGroupRequest
{
    public short Pkid { get; set; }

    [Required, StringLength(100)]
    public string Description { get; set; } = "";
}

// CourseGroupQuery.cs
public class CourseGroupQuery
{
    public string? Keyword { get; set; }
}
```

### SQL — SELECT

```sql
SELECT pkid, Description FROM CourseGroup ORDER BY pkid
```

Keyword filter: `WHERE Description LIKE @Keyword` (escape `[`, `%`, `_`).

### SQL — INSERT

```sql
INSERT INTO CourseGroup (Description) VALUES (@Description);
SELECT CAST(SCOPE_IDENTITY() AS smallint);
```

### SQL — UPDATE

```sql
UPDATE CourseGroup SET Description = @Description WHERE pkid = @Pkid
```

### SQL — Delete guard + DELETE

```sql
SELECT CASE WHEN EXISTS (SELECT 1 FROM Course WHERE CourseGroup_pkid = @pkid) THEN 1 ELSE 0 END;
DELETE FROM CourseGroup WHERE pkid = @pkid;   -- catch SQL 547 → 409
```

### N-N Sync Pattern

N/A

### Special Column Notes

- `smallint` IDENTITY PK → C# `short`. Route `{id}` with `short` parameter.
- The cascade from `Course` is handled by the delete guard above. Do not rely on the DB to block deletes.

---

## Frontend Notes

### Delete Confirmation Message

```
確定要刪除主代碼 <b>${item.pkid}</b>「${item.description}」？
```

### Session Storage Keys

| Key | Contents |
|-----|----------|
| `course-group-list-filters` | Last query filter values |
| `course-group-list-sort` | `{ sortField, sortOrder }` (default `pkid`, ASC) |
| `course-group-list-page` | `{ first, rows }` |

### Form

- `pkid` is not shown on create. On edit it is shown read-only.
- `Description` is required, max 100 characters.

### Delete error handling

Show the server's 409 message in the toast. The list does not reload on error.

---

## Sidebar placement

Group **課程管理 Course** (exists in `app.ts`). Add:
- label `課程群組 CourseGroup`, icon `pi pi-sitemap`, route `/course-groups`

---

## Files to create / modify

| Layer | File | Action |
|-------|------|--------|
| API | `src/CMS.API/Models/CourseGroup.cs` | create |
| API | `src/CMS.API/Models/CourseGroupRequest.cs` | create |
| API | `src/CMS.API/Models/CourseGroupQuery.cs` | create (includes `CourseGroupLookup`) |
| API | `src/CMS.API/Repositories/ICourseGroupRepository.cs` | create (includes `CourseGroupDeleteResult` enum) |
| API | `src/CMS.API/Repositories/CourseGroupRepository.cs` | create |
| API | `src/CMS.API/Controllers/CourseGroupsController.cs` | create |
| API | `src/CMS.API/Controllers/LookupsController.cs` | modify: add `course-groups` |
| API | `src/CMS.API/Repositories/LookupRepository.cs` | modify: add lookup method |
| API | `src/CMS.API/Program.cs` | modify: DI registration |
| API test | `src/CMS.API.Tests/CourseGroupsApiTests.cs` | create |
| API test | `src/CMS.API.Tests/FakeCourseGroupRepository.cs` | create |
| NG | `src/CMS.NG/src/app/core/models/course-group.model.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/course-group.service.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/course-group.service.spec.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/lookup.service.ts` | modify: add `courseGroups()` |
| NG | `src/CMS.NG/src/app/features/course-groups/course-group-list/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/course-groups/course-group-detail/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/course-groups/course-group-form/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/app.routes.ts` | modify: add routes |
| NG | `src/CMS.NG/src/app/app.ts` | modify: add 課程群組 CourseGroup to group 課程管理 Course |
