# Build Spec for HotCourse
- database schema: `.\database\course.sql`
- reference: `spec/sample1.spec.md` (Course → HotCourse primary-foreign link)

---

## Summary

`HotCourse` (熱門課程) is the ordered list of courses promoted as "hot". Each row points to one `Course` and can be switched off with `Enable` without deleting it.

| Item | Detail |
|------|--------|
| Primary Key | `pkid` int IDENTITY |
| Foreign Keys | `Course_pkid` → `Course.pkid` |
| Required Fields | `DisplayOrder`, `Course_pkid`, `Enable` (DB default 1) |
| N-N Relationships | N/A |
| Primary-Foreign Links | N/A (no table references HotCourse) |
| Query Filters | keyword (Course.CourseId, Course.Title), Course_pkid, Enable |
| Default Sort | `DisplayOrder ASC, pkid DESC` |

---

## Localization

### Chinese Table Name

- HotCourse: 熱門課程
- Description: 首頁熱門課程排序清單

### Chinese Column Names

- pkid: 主代碼
- DisplayOrder: 顯示順序
- Course_pkid: 課程
- Enable: 啟用

---

## Required Fields

Required (NOT NULL): `DisplayOrder`, `Course_pkid`, `Enable`

Optional (nullable): none

`Enable` has DB default `1`; the form defaults it to on.

---

## Foreign Keys

- **Course_pkid** → `Course.pkid` (required)
  - Alias as `CoursePkid` in SELECT.
  - Option label = `CourseId + ' ' + Title` (CourseId alone is not readable; Title alone is not unique).
  - Order by `CourseId ASC`.
  - About 1,100 courses: `p-select` with `[filter]="true"` and `[virtualScroll]="true" [virtualScrollItemSize]="43"`.
  - Insert/update with a course pkid that does not exist → SQL 547 → **400** `{ message: "找不到指定的課程" }`.

---

## Foreign-Primary Links

- **Course_pkid** → `/courses/{coursePkid}` (course detail). Shown in list (on the 簡介代碼 cell) and detail.

---

## Primary-Foreign Links

N/A

---

## N-N Relationships

N/A

---

## Query Filters

- **keyword**: LIKE on `Course.CourseId`, `Course.Title` (escape `[ % _`).
- **coursePkid**: exact match `h.Course_pkid`. Dropdown from `GET /api/lookups/courses`.
- **enable**: tri-state bool, exact match `h.Enable`.

---

## Lookup Endpoints Required

| Route | Status | Returns |
|-------|--------|---------|
| `GET /api/lookups/courses` | New | `{ pkid, label }`, label `CourseId + ' ' + Title`, ordered by `CourseId` |

---

## API Endpoints

| Method | Route | Notes |
|--------|-------|-------|
| `GET` | `/api/hot-courses` | List all, `DisplayOrder, pkid DESC` |
| `POST` | `/api/hot-courses/query` | Filtered query (body: `HotCourseQuery`) |
| `GET` | `/api/hot-courses/{id:int}` | Get by pkid. 404 if missing |
| `POST` | `/api/hot-courses` | Create. 201 `{ pkid }`. 400 if course missing |
| `PUT` | `/api/hot-courses` | Update, pkid from body. 204 / 404. 400 if course missing |
| `DELETE` | `/api/hot-courses/{id:int}` | 204 / 404. Nothing references HotCourse |

---

## Backend Notes

### Models

```csharp
public class HotCourse
{
    public int Pkid { get; set; }
    public int DisplayOrder { get; set; }
    public int CoursePkid { get; set; }
    public bool Enable { get; set; }
    // Read-only, from JOIN Course
    public string CourseId { get; set; } = "";
    public string CourseTitle { get; set; } = "";
}

public class CourseLookup { public int Pkid { get; set; } public string Label { get; set; } = ""; }

public class HotCourseRequest
{
    public int Pkid { get; set; }
    [Range(0, int.MaxValue)] public int DisplayOrder { get; set; }
    [Range(1, int.MaxValue)] public int CoursePkid { get; set; }
    public bool Enable { get; set; } = true;
}

public class HotCourseQuery
{
    public string? Keyword { get; set; }
    public int? CoursePkid { get; set; }
    public bool? Enable { get; set; }
}
```

### SQL — SELECT

```sql
SELECT h.pkid, h.DisplayOrder, h.Course_pkid AS CoursePkid, h.Enable,
       c.CourseId, c.Title AS CourseTitle
FROM HotCourse h
JOIN Course c ON c.pkid = h.Course_pkid
ORDER BY h.DisplayOrder, h.pkid DESC
```

### SQL — INSERT / UPDATE

```sql
INSERT INTO HotCourse (DisplayOrder, Course_pkid, Enable) VALUES (@DisplayOrder, @CoursePkid, @Enable);
SELECT CAST(SCOPE_IDENTITY() AS int);

UPDATE HotCourse SET DisplayOrder = @DisplayOrder, Course_pkid = @CoursePkid, Enable = @Enable WHERE pkid = @Pkid;
```

Catch SQL 547 on both → `CourseNotFoundException` → 400.

---

## Frontend Notes

### Delete Confirmation Message

```
確定要刪除主代碼 <b>${item.pkid}</b>「${item.courseId}」？
```

### Session Storage Keys

| Key | Contents |
|-----|----------|
| `hot-course-list-filters` | Last query filter values |
| `hot-course-list-sort` | `{ sortField, sortOrder }` (default `displayOrder` ASC) |
| `hot-course-list-page` | `{ first, rows }` |

Incoming query param `coursePkid` (from the Course list/detail) overrides the saved filter: filters become `{ coursePkid }` only, and are saved.

### Form

- `pkid` read-only on edit, hidden on create.
- `displayOrder`: `p-inputnumber`, required, min 0.
- `coursePkid`: `p-select` (filter + virtual scroll), required. When opened as `/hot-courses/new?coursePkid=N`, preselect N.
- `enable`: `p-toggleswitch`, default on.
- 400 / 409 from the API: show the server message, stay on the form.

### Course list and detail (link into HotCourse)

- Course list: column `對應熱門課程`, button `查看熱門課程` (icon `pi pi-star`) → `/hot-courses?coursePkid={pkid}`.
- Course detail: toolbar button `查看熱門課程` → same route.

---

## Sidebar placement

Group **課程管理 Course**: `熱門課程 HotCourse`, icon `pi pi-star`, route `/hot-courses`.

---

## Files to create / modify

| Layer | File | Action |
|-------|------|--------|
| API | `Models/HotCourse.cs` (+ `CourseLookup`), `HotCourseRequest.cs`, `HotCourseQuery.cs` | create |
| API | `Repositories/IHotCourseRepository.cs`, `HotCourseRepository.cs` | create |
| API | `Controllers/HotCoursesController.cs` | create |
| API | `Controllers/LookupsController.cs`, `Repositories/LookupRepository.cs` | modify: `courses` lookup |
| API | `Program.cs` | modify: DI |
| API test | `HotCoursesApiTests.cs`, `FakeHotCourseRepository.cs` | create |
| NG | `core/models/hot-course.model.ts`, `core/services/hot-course.service.ts` (+ spec) | create |
| NG | `core/services/lookup.service.ts` (+ spec) | modify: `courses()` |
| NG | `features/hot-courses/hot-course-{list,detail,form}/*` | create |
| NG | `app.routes.ts`, `app.ts` | modify |
| NG | `features/courses/course-list/*`, `course-detail/*` | modify: 查看熱門課程 link |
