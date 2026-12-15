# Build Spec for Partner
- database schema: `.\database\course.sql` (same table also defined in `promotion.sql`, identical columns)

---

## Summary

`Partner` is a course provider (合作廠商). Courses, certifications, partner–course-group links and promotions reference it. It has no foreign keys of its own.

| Item | Detail |
|------|--------|
| Primary Key | `pkid` smallint IDENTITY |
| Foreign Keys | None |
| Required Fields | `Name`, `AppKey`, `NameOnPartnerMenu`, `NameOnCourseDetailPage`, `DisplayOrder` |
| N-N Relationships | N/A. `PartnerCourseGroup` is an entity with its own pkid and `Description`, so it is treated as a child (see Primary-Foreign Links) |
| Primary-Foreign Links | `Certification`, `Course`, `PartnerCourseGroup`, `Promotion2` (via `RelatedPartner_pkid`) |
| Query Filters | keyword (Name, AppKey, NameOnPartnerMenu, NameOnCourseDetailPage) |
| Default Sort | `DisplayOrder ASC, pkid DESC` |

---

## Localization

### Chinese Table Name

- Partner: 合作廠商
- Description: 課程合作廠商主資料

### Chinese Column Names

- pkid: 主代碼
- Name: 廠商名稱
- AppKey: 應用代碼
- NameOnPartnerMenu: 選單顯示名稱
- NameOnCourseDetailPage: 課程頁顯示名稱
- DisplayOrder: 顯示順序
- ImageFilename: 圖片檔名

> AppKey and the display-name labels are inferred from the column names. Confirm before build.

---

## Required Fields

Required (NOT NULL): `Name`, `AppKey`, `NameOnPartnerMenu`, `NameOnCourseDetailPage`, `DisplayOrder`

Optional (nullable): `ImageFilename`

---

## Foreign Keys

N/A. `Partner` has no foreign key columns.

---

## Foreign-Primary Links

N/A. `Partner` has no foreign key columns.

---

## Primary-Foreign Links

Child entities that reference `Partner.pkid`:

| Child table | FK column | Column header (zh-TW) | Button | Route target | Query param |
|-------------|-----------|-----------------------|--------|--------------|-------------|
| `Course` | `Partner_pkid` | 課程 | `pi pi-list` | `/courses?partnerPkid={pkid}` | `partnerPkid` |
| `Certification` | `Partner_pkid` | 認證 | `pi pi-list` | `/certifications?partnerPkid={pkid}` | `partnerPkid` |
| `PartnerCourseGroup` | `Partner_pkid` | 課程群組對應 | `pi pi-list` | `/partner-course-groups?partnerPkid={pkid}` | `partnerPkid` |
| `Promotion2` | `RelatedPartner_pkid` | 促銷活動 | `pi pi-list` | `/promotions?relatedPartnerPkid={pkid}` | `relatedPartnerPkid` |

> None of these list routes exist in this repo yet. Leave the buttons out until those features are built.

---

## N-N Relationships

N/A. `PartnerCourseGroup` (Partner ↔ CourseGroup, with its own `pkid`, `DisplayOrder`, `Description`) is an entity and is covered under Primary-Foreign Links.

---

## Query Filters

`POST /api/partners/query` accepts:

- **keyword**: LIKE on `Name`, `AppKey`, `NameOnPartnerMenu`, `NameOnCourseDetailPage`. All are short nvarchar columns (≤200).
- No FK filters.
- No bool filters.
- No date filters.

---

## Lookup Endpoints Required

| Route | Status | Returns |
|-------|--------|---------|
| `GET /api/lookups/partners` | New | Slim list `{ pkid, name }` ordered by `DisplayOrder, pkid`. Used as the FK dropdown in Course, Certification, PartnerCourseGroup and Promotion2. |

---

## API Endpoints

| Method | Route | Notes |
|--------|-------|-------|
| `GET` | `/api/partners` | List all, ordered by `DisplayOrder, pkid DESC` |
| `POST` | `/api/partners/query` | Filtered query (body: `PartnerQuery`) |
| `GET` | `/api/partners/{id}` | Get by pkid (`short`); 404 when missing |
| `POST` | `/api/partners` | Create (pkid from IDENTITY). Returns 201 with `{ pkid }` |
| `PUT` | `/api/partners` | Update; pkid from body. 404 when missing |
| `DELETE` | `/api/partners/{id}` | Delete. 404 when missing. 409 when referenced by Course, Certification, PartnerCourseGroup or Promotion2 (FK violation 547) |

Auth: no `[Authorize]` / `[AllowAnonymous]` exception. Follows the existing AppRole and PublishStatus controllers (none).

---

## Backend Notes

### Models

```csharp
// Partner.cs — response
public class Partner
{
    public short Pkid { get; set; }
    public string Name { get; set; } = "";
    public string AppKey { get; set; } = "";
    public string NameOnPartnerMenu { get; set; } = "";
    public string NameOnCourseDetailPage { get; set; } = "";
    public int DisplayOrder { get; set; }
    public string? ImageFilename { get; set; }
}

// PartnerRequest.cs — write DTO (pkid omitted; IDENTITY)
public class PartnerRequest
{
    public short Pkid { get; set; }   // ignored on create, required on update

    [Required, StringLength(50)]
    public string Name { get; set; } = "";

    [Required, StringLength(10)]
    public string AppKey { get; set; } = "";

    [Required, StringLength(200)]
    public string NameOnPartnerMenu { get; set; } = "";

    [Required, StringLength(50)]
    public string NameOnCourseDetailPage { get; set; } = "";

    [Required]
    public int DisplayOrder { get; set; }

    [StringLength(50)]
    public string? ImageFilename { get; set; }
}

// PartnerQuery.cs — search
public class PartnerQuery
{
    public string? Keyword { get; set; }
}
```

### SQL — SELECT

```sql
SELECT pkid, Name, AppKey, NameOnPartnerMenu, NameOnCourseDetailPage, DisplayOrder, ImageFilename
FROM Partner
ORDER BY DisplayOrder, pkid DESC
```

### SQL — INSERT

Writable: `Name`, `AppKey`, `NameOnPartnerMenu`, `NameOnCourseDetailPage`, `DisplayOrder`, `ImageFilename`. Exclude `pkid` (IDENTITY). End with `SELECT CAST(SCOPE_IDENTITY() AS smallint)`.

### SQL — UPDATE

Writable: the same columns as INSERT. `pkid` is the WHERE key.

### SQL — DELETE

`DELETE FROM Partner WHERE pkid = @pkid`. Catch SQL error 547 (FK violation) and return 409.

### N-N Sync Pattern

N/A

### Special Column Notes

- `smallint` IDENTITY PK → C# `short`. Route `{id}` with `short` parameter.
- `AppKey` is `varchar(10)`. Dapper maps it to `string`, no type handler needed.
- `DisplayOrder` is `int`, not `smallint`.
- `ImageFilename` is a filename only. No upload handling in this build.

---

## Frontend Notes

### Delete Confirmation Message

```
確定要刪除主代碼 <b>${item.pkid}</b>「${item.name}」？
```

### Session Storage Keys

| Key | Contents |
|-----|----------|
| `partner-list-filters` | Last query filter values |
| `partner-list-sort` | `{ sortField, sortOrder }` (default `displayOrder`, ASC) |
| `partner-list-page` | `{ first, rows }` |

Incoming query params: none.

### Lookup Binding in List

No FK columns in the list.

### Date Handling

N/A

### Special Form Behaviors

- `pkid` is not shown in the form on create. It is generated by the database.
- `pkid` is shown read-only on edit.
- `DisplayOrder` is `p-inputnumber`, min 0, required.
- `ImageFilename` is a text input. Max 50 characters.

### Sub-panels (edit mode only)

N/A

---

## Sidebar placement

Group: **課程管理 Course**. This group is new. It does not exist in `app.ts` yet, so create it.
- Group icon: `pi pi-book`
- Item: `合作廠商 Partner`, icon `pi pi-building`, route `/partners`

---

## Files to create / modify

| Layer | File | Action |
|-------|------|--------|
| API | `src/CMS.API/Models/Partner.cs` | create |
| API | `src/CMS.API/Models/PartnerRequest.cs` | create |
| API | `src/CMS.API/Models/PartnerQuery.cs` | create |
| API | `src/CMS.API/Repositories/IPartnerRepository.cs` | create |
| API | `src/CMS.API/Repositories/PartnerRepository.cs` | create |
| API | `src/CMS.API/Controllers/PartnersController.cs` | create |
| API | `src/CMS.API/Controllers/LookupsController.cs` | modify: add `partners` |
| API | `src/CMS.API/Repositories/LookupRepository.cs` | modify: add lookup method and `PartnerLookup` model |
| API | `src/CMS.API/Program.cs` | modify: DI registration |
| API test | `src/CMS.API.Tests/PartnersApiTests.cs` | create |
| API test | `src/CMS.API.Tests/FakePartnerRepository.cs` | create |
| NG | `src/CMS.NG/src/app/core/models/partner.model.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/partner.service.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/partner.service.spec.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/lookup.service.ts` | modify: add `partners()` |
| NG | `src/CMS.NG/src/app/features/partners/partner-list/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/partners/partner-detail/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/partners/partner-form/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/app.routes.ts` | modify: add routes |
| NG | `src/CMS.NG/src/app/app.ts` | modify: new nav group 課程管理 Course |
