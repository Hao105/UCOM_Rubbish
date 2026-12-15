# Build Spec for Course
- database schema: `.\database\course.sql`
- reference: `spec/sample1.spec.md` (scope narrowed for this build; see "Deferred")

---

## Summary

`Course` (課程) is the central entity of the course sub-system. It belongs to a `Partner` (原廠), optionally to a `CourseGroup` (課程群組), and has a `PublishStatus` (上架狀態). It has N-N relationships with `Certification` (`CourseInCertification`) and `JobCategory` (`CourseJobCategories`).

| Item | Detail |
|------|--------|
| Primary Key | `pkid` int IDENTITY |
| Foreign Keys | `Partner_pkid` → `Partner.pkid` (required); `CourseGroup_pkid` → `CourseGroup.pkid` (nullable); `PublishStatus_pkid` → `PublishStatus.pkid` (required) |
| Required Fields | `Title`, `CourseId`, `ProdCourseId`, `FriendlyUrl`, `DisplayOrder`, `Partner_pkid`, `PublishStatus_pkid`, `ScheduleOn`, `ScheduleOff`, `Hour`, `ListPrice`, `LearningCredit`, `CanRepeat` |
| N-N Relationships | `CourseInCertification` (Course ↔ Certification); `CourseJobCategories` (Course ↔ JobCategory) |
| Primary-Foreign Links | Deferred (see below). Child tables exist in the DDL but have no CRUD in this repo yet |
| Query Filters | keyword (Title, OfficialTitle, CourseId, ProdCourseId, FriendlyUrl); Partner, CourseGroup, PublishStatus; ScheduleOn range; ScheduleOff range; CanRepeat (tri-state) |
| Default Sort | `DisplayOrder ASC, pkid DESC` |

---

## Localization

### Chinese Table Name

- Course: 課程
- Description: 訓練課程主資料

### Chinese Column Names

Labels for the list page follow the columns you specified. The rest are inferred from sample1.

- pkid: 主代碼
- DisplayOrder: 顯示順序
- CourseId: 簡介代碼
- ProdCourseId: 科目代碼
- Title: 課程名稱
- OfficialTitle: 官方課程名稱
- FriendlyUrl: 友善網址
- Partner_pkid: 原廠
- CourseGroup_pkid: 課程群組
- PublishStatus_pkid: 上架狀態
- ScheduleOn: 上架日期
- ScheduleOff: 下架日期
- Hour: 時數
- ListPrice: 定價
- LearningCredit: 點數
- CanRepeat: 允許重聽
- Material: 教材
- Objective: 課程目標
- Target: 適合對象
- Prerequisites: 先備知識
- Outline: 課程大綱
- TowardCertOrExam: 考試／認證說明
- Note: 備註
- OtherInfo: 其他資訊
- CertificationPkids: 認證
- JobCategoryPkids: 職類

---

## List Page Columns

Column order as you specified. `table.column` entries are FK lookups, resolved by JOIN.

| # | Field (camelCase) | Source | Label | Sortable |
|---|-------------------|--------|-------|----------|
| 1 | pkid | `Course.pkid` | 主代碼 | yes |
| 2 | displayOrder | `Course.DisplayOrder` | 顯示順序 | yes |
| 3 | courseId | `Course.CourseId` | 簡介代碼 | yes |
| 4 | prodCourseId | `Course.ProdCourseId` | 科目代碼 | yes |
| 5 | title | `Course.Title` | 課程名稱 | yes |
| 6 | partner.name | `Partner.Name` via `Partner_pkid` | 原廠 | yes |
| 7 | courseGroup.description | `CourseGroup.Description` via `CourseGroup_pkid` (LEFT JOIN, may be null) | 課程群組 | yes |
| 8 | publishStatus.description | `PublishStatus.Description` via `PublishStatus_pkid` | 上架狀態 | yes |
| 9 | scheduleOn | `Course.ScheduleOn` | 上架日期 | yes |
| 10 | scheduleOff | `Course.ScheduleOff` | 下架日期 | yes |
| 11 | hour | `Course.Hour` | 時數 | yes |
| 12 | listPrice | `Course.ListPrice` | 定價 | yes |
| 13 | learningCredit | `Course.LearningCredit` | 點數 | yes |
| 14 | canRepeat | `Course.CanRepeat` (✓ / —) | 允許重聽 | yes |

Backend: the list response includes three read-only label fields: `PartnerName`, `CourseGroupDescription`, `PublishStatusDescription`.
Frontend: `partner.name` in the table maps to `partnerName` in the model.

---

## Required Fields

Required (NOT NULL, excluding IDENTITY PK):
- `Title`, `CourseId`, `ProdCourseId`, `FriendlyUrl`, `DisplayOrder`
- `Partner_pkid`, `PublishStatus_pkid`
- `ScheduleOn`, `ScheduleOff`
- `Hour`, `ListPrice`, `LearningCredit`, `CanRepeat`

Optional (nullable): `OfficialTitle`, `CourseGroup_pkid`, `Material`, `Objective`, `Target`, `Prerequisites`, `Outline`, `TowardCertOrExam`, `Note`, `OtherInfo`.

---

## Foreign Keys

- **Partner_pkid** → `Partner.pkid` (required)
  - Form: `p-select`, label = `Name`, order by `DisplayOrder, pkid DESC`, source `GET /api/lookups/partners`.
  - List: displays `Partner.Name` via JOIN.
- **CourseGroup_pkid** → `CourseGroup.pkid` (nullable, "無" option)
  - Form: `p-select` with a null option, label = `Description`, order by `pkid ASC`, source `GET /api/lookups/course-groups` (new).
  - List: displays `CourseGroup.Description` via LEFT JOIN.
- **PublishStatus_pkid** → `PublishStatus.pkid` (required)
  - Form: `p-select`, label = `Description`, order by `pkid ASC`, source `GET /api/lookups/publish-statuses` (exists).
  - List: displays `PublishStatus.Description` via JOIN.

SELECT aliases: `Partner_pkid AS PartnerPkid`, `CourseGroup_pkid AS CourseGroupPkid`, `PublishStatus_pkid AS PublishStatusPkid`.

---

## Foreign-Primary Links

Shown on the detail page (and the list, as text):
- Partner → `/partners/{PartnerPkid}` (exists)
- PublishStatus → `/publish-statuses/{PublishStatusPkid}` (exists)
- CourseGroup → text only. No CourseGroup CRUD exists yet.

Only show a link when the value is not null.

---

## Primary-Foreign Links

Child tables that reference `Course.pkid`: `CourseFAQ`, `CourseRelatedLink`, `HotCourse`, `ClassSection`, `CourseRecomm`. See **Deferred** below. Nothing is built for them in this build.

---

## N-N Relationships

### CourseInCertification — Course ↔ Certification

- Junction: `CourseInCertification` (`Course_pkid` int, `Certification_pkid` int)
- Lookup: `GET /api/lookups/certifications` (new). Returns `{ pkid, label }` where label = `Title` (RTRIM) with the Partner name, ordered by `Partner_pkid, Title`.
- Form: `p-multiselect`, `display="chip"`, `[filter]="true"`, `[maxSelectedLabels]="9999"`.
- Detail: list of selected certification labels.
- Request field: `CertificationPkids` `List<int>`.
- Save: `DELETE FROM CourseInCertification WHERE Course_pkid = @Pkid`, then bulk INSERT.

### CourseJobCategories — Course ↔ JobCategory

- Junction: `CourseJobCategories` (`Course_pkid` int, `JobCategory_pkid` smallint)
- Lookup: `GET /api/lookups/job-categories` (new). Returns `{ pkid, description }` ordered by `pkid`.
- Form: `p-multiselect`, same settings as above.
- Detail: list of selected descriptions.
- Request field: `JobCategoryPkids` `List<short>`.
- Save: same delete-then-insert pattern.

---

## Query Filters

`POST /api/courses/query` accepts:

- **keyword**: LIKE on `Title`, `OfficialTitle`, `CourseId`, `ProdCourseId`, `FriendlyUrl`. Excludes the nvarchar(4000) and max columns.
- **PartnerPkid** (`short?`): exact match. Dropdown from `GET /api/lookups/partners`.
- **CourseGroupPkid** (`short?`): exact match. Dropdown from `GET /api/lookups/course-groups`.
- **PublishStatusPkid** (`byte?`): exact match. Dropdown from `GET /api/lookups/publish-statuses`.
- **ScheduleOnFrom / ScheduleOnTo** (`DateOnly?`): `ScheduleOn BETWEEN` (both inclusive).
- **ScheduleOffFrom / ScheduleOffTo** (`DateOnly?`): `ScheduleOff BETWEEN` (both inclusive).
- **CanRepeat** (`bool?`): tri-state (null = no filter).

---

## Lookup Endpoints Required

| Route | Status | Returns |
|-------|--------|---------|
| `GET /api/lookups/partners` | Exists | `{ pkid, name }` |
| `GET /api/lookups/publish-statuses` | Exists | `{ pkid, description }` |
| `GET /api/lookups/course-groups` | New | `{ pkid, description }` ordered by `pkid` |
| `GET /api/lookups/certifications` | New | `{ pkid, label }` ordered by `Partner_pkid, Title` |
| `GET /api/lookups/job-categories` | New | `{ pkid, description }` ordered by `pkid` |

---

## API Endpoints

| Method | Route | Notes |
|--------|-------|-------|
| `GET` | `/api/courses` | List all (joined labels), ordered by `DisplayOrder, pkid DESC` |
| `POST` | `/api/courses/query` | Filtered query (body: `CourseQuery`) |
| `GET` | `/api/courses/{id}` | Get by pkid, including `CertificationPkids` and `JobCategoryPkids`. 404 if missing |
| `POST` | `/api/courses` | Create. Returns 201 with `{ pkid }` |
| `PUT` | `/api/courses` | Update, pkid from body. 404 if missing |
| `DELETE` | `/api/courses/{id}` | Delete (and its N-N rows). 404 if missing. 409 if a deferred child table still references it |

Auth: none (matches the other controllers).

---

## Backend Notes

### Models

```csharp
// Course.cs — response
public class Course
{
    public int Pkid { get; set; }
    public string Title { get; set; } = "";
    public string? OfficialTitle { get; set; }
    public string CourseId { get; set; } = "";
    public string ProdCourseId { get; set; } = "";
    public string FriendlyUrl { get; set; } = "";
    public int DisplayOrder { get; set; }
    public short PartnerPkid { get; set; }
    public short? CourseGroupPkid { get; set; }
    public byte PublishStatusPkid { get; set; }
    public DateOnly ScheduleOn { get; set; }
    public DateOnly ScheduleOff { get; set; }
    public short Hour { get; set; }
    public decimal ListPrice { get; set; }
    public decimal LearningCredit { get; set; }
    public string? Material { get; set; }
    public string? Objective { get; set; }
    public string? Target { get; set; }
    public string? Prerequisites { get; set; }
    public string? Outline { get; set; }
    public string? TowardCertOrExam { get; set; }
    public string? Note { get; set; }
    public string? OtherInfo { get; set; }
    public bool CanRepeat { get; set; }

    // Read-only labels from JOIN (list + detail)
    public string PartnerName { get; set; } = "";
    public string? CourseGroupDescription { get; set; }
    public string PublishStatusDescription { get; set; } = "";

    // N-N, populated on GET by pkid
    public List<int> CertificationPkids { get; set; } = [];
    public List<CertificationLookup> Certifications { get; set; } = [];
    public List<short> JobCategoryPkids { get; set; } = [];
    public List<string> JobCategoryDescriptions { get; set; } = [];
}

// CourseRequest.cs — write DTO
public class CourseRequest
{
    public int Pkid { get; set; }
    [Required, StringLength(200)] public string Title { get; set; } = "";
    [StringLength(300)] public string? OfficialTitle { get; set; }
    [Required, StringLength(50)] public string CourseId { get; set; } = "";
    [Required, StringLength(50)] public string ProdCourseId { get; set; } = "";
    [Required, StringLength(100)] public string FriendlyUrl { get; set; } = "";
    [Required] public int DisplayOrder { get; set; }
    [Required] public short PartnerPkid { get; set; }
    public short? CourseGroupPkid { get; set; }
    [Required] public byte PublishStatusPkid { get; set; }
    [Required] public DateOnly ScheduleOn { get; set; }
    [Required] public DateOnly ScheduleOff { get; set; }
    [Required] public short Hour { get; set; }
    [Required] public decimal ListPrice { get; set; }
    [Required] public decimal LearningCredit { get; set; }
    [StringLength(500)] public string? Material { get; set; }
    [StringLength(4000)] public string? Objective { get; set; }
    [StringLength(500)] public string? Target { get; set; }
    [StringLength(4000)] public string? Prerequisites { get; set; }
    public string? Outline { get; set; }            // nvarchar(max)
    public string? TowardCertOrExam { get; set; }   // nvarchar(max)
    [StringLength(4000)] public string? Note { get; set; }
    [StringLength(4000)] public string? OtherInfo { get; set; }
    public bool CanRepeat { get; set; }
    public List<int> CertificationPkids { get; set; } = [];
    public List<short> JobCategoryPkids { get; set; } = [];
}

// CourseQuery.cs
public class CourseQuery
{
    public string? Keyword { get; set; }
    public short? PartnerPkid { get; set; }
    public short? CourseGroupPkid { get; set; }
    public byte? PublishStatusPkid { get; set; }
    public DateOnly? ScheduleOnFrom { get; set; }
    public DateOnly? ScheduleOnTo { get; set; }
    public DateOnly? ScheduleOffFrom { get; set; }
    public DateOnly? ScheduleOffTo { get; set; }
    public bool? CanRepeat { get; set; }
}
```

### SQL — SELECT

```sql
SELECT c.pkid, c.Title, c.OfficialTitle, c.CourseId, c.ProdCourseId, c.FriendlyUrl,
       c.DisplayOrder, c.Partner_pkid AS PartnerPkid, c.CourseGroup_pkid AS CourseGroupPkid,
       c.PublishStatus_pkid AS PublishStatusPkid, c.ScheduleOn, c.ScheduleOff, c.Hour,
       c.ListPrice, c.LearningCredit, c.Material, c.Objective, c.Target, c.Prerequisites,
       c.Outline, c.TowardCertOrExam, c.Note, c.OtherInfo, c.CanRepeat,
       p.Name AS PartnerName,
       cg.Description AS CourseGroupDescription,
       ps.Description AS PublishStatusDescription
FROM Course c
JOIN Partner p ON p.pkid = c.Partner_pkid
LEFT JOIN CourseGroup cg ON cg.pkid = c.CourseGroup_pkid
JOIN PublishStatus ps ON ps.pkid = c.PublishStatus_pkid
```

`GetById` adds the two N-N queries on the same connection (`CourseInCertification` joined to `Certification` + `Partner`, and `CourseJobCategories` joined to `JobCategory`).

### SQL — INSERT / UPDATE

- INSERT: all writable columns (everything except `pkid`). `SELECT CAST(SCOPE_IDENTITY() AS int)`.
- UPDATE: same columns, `WHERE pkid = @Pkid`.
- DELETE: delete N-N rows first, then the Course row. Catch SQL 547 and return 409.

### N-N Sync Pattern

Inside the same transaction, after INSERT or UPDATE:
1. `DELETE FROM CourseInCertification WHERE Course_pkid = @Pkid`; bulk INSERT `CertificationPkids`.
2. `DELETE FROM CourseJobCategories WHERE Course_pkid = @Pkid`; bulk INSERT `JobCategoryPkids`.

### Special Column Notes

- `ListPrice` `decimal(9,0)` → `decimal`, with no fractional digits in the form.
- `LearningCredit` `decimal(9,1)` → `decimal`, one fractional digit in the form.
- `Hour` `smallint` → `short`.
- `ScheduleOn` / `ScheduleOff` `date` → `DateOnly`. `DateOnlyTypeHandler` is already registered in `Program.cs`.
- `CertificationPkids` and the Certification lookup `label` use `RTRIM` (the `Certification.Title` column is `nchar(100)`).

---

## Frontend Notes

### Form

- Reactive Forms. `forkJoin` for parallel lookups: partners, course-groups, publish-statuses, certifications, job-categories. In edit mode, also `GET /api/courses/{id}`.
- `ScheduleOn` / `ScheduleOff`: `p-datepicker`. ISO string ↔ `Date` on load and save.
- `ScheduleOff` default: when `ScheduleOn` changes to a `Date` value, set `ScheduleOff` to `ScheduleOn + 10 years` with `{ emitEvent: false }`. In edit mode, the loaded `ScheduleOff` must win, so patch it after `ScheduleOn`.
- `CertificationPkids` and `JobCategoryPkids`: `p-multiselect`.
- `CourseGroupPkid`: `p-select` with a "無" option (value `null`).
- `ListPrice` and `Hour`: `p-inputnumber`. `LearningCredit`: `p-inputnumber` with `[minFractionDigits]="1" [maxFractionDigits]="1"`.
- `CanRepeat`: `p-toggleswitch`.
- `Outline` and `TowardCertOrExam`: `textarea`. The other long text fields: `textarea` with `rows="3"`.

### List

- Session storage keys: `course-list-filters`, `course-list-sort`, `course-list-page`. Default sort `displayOrder`, ASC.
- Filter drawer: keyword, Partner, CourseGroup, PublishStatus (all `p-select`, with `appendTo="body"`), ScheduleOn range, ScheduleOff range (`p-datepicker` range), CanRepeat tri-state.
- `confirmDelete` message: `確定要刪除主代碼 <b>${item.pkid}</b>「${item.courseId}」？`
- Incoming `partnerPkid` query param overrides saved filter state (for cross-entity navigation later).

### Detail

- Shows all scalar fields. Foreign-Primary links as described above.
- Shows the N-N selections as chips.

### Date utilities

Create `core/utils/date.util.ts` with `toIso(d: Date): string` using local components (`getFullYear`, `getMonth() + 1`, `getDate`). Never use `toISOString().split('T')[0]`. Also `addYears(d: Date, n: number): Date`.

---

## Deferred (not in this build)

- **Primary-Foreign child lists**: `ClassSection`, `CourseFAQ`, `CourseRelatedLink`, `CourseRecomm`. These have no CRUD yet. Their buttons and the form sub-panels will be added once they exist.
  - `HotCourse` is built (`spec/course/HotCourse.md`): list column 對應熱門課程 and detail button 查看熱門課程 → `/hot-courses?coursePkid={pkid}`.
- **Copy action** (`POST /api/courses/{id}/copy`) and the copy button in the list.
- **QR code** and **列印PDF** on the detail page.
- **RowAudit logging**. The `RowAuditWriter` and `AuditHelper` referenced in sample1 are not in this repo.
- **CLAUDE.md rules and `spec/dapper.md` / `spec/inline-edit.md`** referenced in the convention doc are not in the repo. This build follows the existing AppRole / PublishStatus / Partner code.

---

## Sidebar placement

Group **課程管理 Course** (exists in `app.ts`, with 合作廠商 Partner). Add:
- label `課程 Course`, icon `pi pi-book`, route `/courses`

---

## Files to create / modify

| Layer | File | Action |
|-------|------|--------|
| API | `src/CMS.API/Models/Course.cs` | create (includes `CertificationLookup`, `JobCategoryLookup` nested or in own files) |
| API | `src/CMS.API/Models/CourseRequest.cs` | create |
| API | `src/CMS.API/Models/CourseQuery.cs` | create |
| API | `src/CMS.API/Repositories/ICourseRepository.cs` | create |
| API | `src/CMS.API/Repositories/CourseRepository.cs` | create |
| API | `src/CMS.API/Controllers/CoursesController.cs` | create |
| API | `src/CMS.API/Controllers/LookupsController.cs` | modify: add `course-groups`, `certifications`, `job-categories` |
| API | `src/CMS.API/Repositories/LookupRepository.cs` | modify: add 3 lookup methods |
| API | `src/CMS.API/Program.cs` | modify: DI registration |
| API test | `src/CMS.API.Tests/CoursesApiTests.cs` | create |
| API test | `src/CMS.API.Tests/FakeCourseRepository.cs` | create |
| NG | `src/CMS.NG/src/app/core/utils/date.util.ts` | create |
| NG | `src/CMS.NG/src/app/core/models/course.model.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/course.service.ts` (+ spec) | create |
| NG | `src/CMS.NG/src/app/core/services/lookup.service.ts` | modify: 3 lookup methods |
| NG | `src/CMS.NG/src/app/features/courses/course-list/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/courses/course-detail/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/features/courses/course-form/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/app.routes.ts` | modify: `/courses` routes |
| NG | `src/CMS.NG/src/app/app.ts` | modify: add 課程 Course to group 課程管理 Course |
