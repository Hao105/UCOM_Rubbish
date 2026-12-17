# Feature Spec — Course（課程）

Sub-system: `course` · Menu: 課程管理 Course › 課程 Course · Table: `dbo.Course`

## Fields
| Column | Display | Type | Required | Notes |
|---|---|---|---|---|
| pkid | 主代碼 | int IDENTITY | — | read-only; assigned on create |
| DisplayOrder | 顯示順序 | int | yes | default sort |
| CourseId | 簡介代碼 | varchar(50) | yes | LIKE filter |
| ProdCourseId | 科目代碼 | varchar(50) | yes | LIKE filter |
| Title | 課程名稱 | nvarchar(200) | yes | LIKE filter |
| OfficialTitle | 正式名稱 | nvarchar(300) | no | LIKE filter |
| FriendlyUrl | 網址代稱 | nvarchar(100) | yes | LIKE filter |
| ScheduleOn | 上架日期 | date | yes | range filter (from / to) |
| ScheduleOff | 下架日期 | date | yes | range filter (from / to); must be ≥ ScheduleOn (400) |
| Hour | 時數 | smallint | yes | |
| ListPrice | 定價 | decimal(9,0) | yes | |
| LearningCredit | 點數 | decimal(9,1) | yes | |
| CanRepeat | 允許重聽 | bit | yes | checkbox filter (unchecked = no filter) |
| Material | 教材 | nvarchar(500) | no | |
| Objective | 課程目標 | nvarchar(4000) | no | |
| Target | 適合對象 | nvarchar(500) | no | |
| Prerequisites | 先修條件 | nvarchar(4000) | no | |
| Outline | 課程大綱 | nvarchar(max) | no | |
| TowardCertOrExam | 認證／考試 | nvarchar(max) | no | |
| Note | 備註 | nvarchar(4000) | no | |
| OtherInfo | 其他資訊 | nvarchar(4000) | no | |

## Foreign keys (FK dropdowns)
| Column | Target | Lookup | Label | Required |
|---|---|---|---|---|
| Partner_pkid | Partner | `GET /api/lookups/partners` | Partner.Name | yes |
| CourseGroup_pkid | CourseGroup | `GET /api/lookups/course-groups` | CourseGroup.Description | no (nullable) |
| PublishStatus_pkid | PublishStatus | `GET /api/lookups/publish-statuses` | PublishStatus.Description | yes |

On list: columns show `partner.name`, `courseGroup.description`, `publishStatus.description` (JOIN, not raw pkids).
FK violation on create/update (SQL 547 on the Course row or junction) → `400`.

## n-n relationships
| Junction | Columns | Related | Lookup |
|---|---|---|---|
| CourseJobCategories | Course_pkid, JobCategory_pkid (PK both) | JobCategory | `GET /api/lookups/job-categories` |

- Request field `JobCategoryPkids: int[]` is the full desired set.
- **Update** runs in one transaction: UPDATE Course, then delete-then-reinsert junction rows.
- **Create** runs in one transaction: INSERT Course (SCOPE_IDENTITY), then insert junction rows.
- **Delete** runs in one transaction: delete junction rows, then Course. Other references (child tables below) → 547 → `409`.
- GET {id} returns `jobCategoryPkids`; list/query do not.

## Out of scope (deviation)
Child and sibling tables that reference Course are not scaffolded: `CourseFAQ`, `CourseRelatedLink`, `CourseRecomm`, `CourseInCertification`, `HotCourse`. Deleting a Course that has rows in these tables returns 409.

## API
GET all · POST query · GET {pkid} · POST create (201) · PUT update (pkid in body, 204/404) · DELETE {pkid} (204/404/409).
Default sort: DisplayOrder, pkid.

## Query filters (list drawer)
- Keyword (LIKE over Title, OfficialTitle, CourseId, ProdCourseId, FriendlyUrl)
- Partner, CourseGroup, PublishStatus dropdowns (each `null` = all)
- JobCategory dropdown (EXISTS on the junction)
- ScheduleOn range (from / to), ScheduleOff range (from / to)
- CanRepeat checkbox — unchecked sends `null`, never `false`

Session key: `course-list-filters`.

## Frontend
- Routes `/courses`, `/courses/new`, `/courses/:id`, `/courses/:id/edit`; sidebar under 課程管理 Course.
- Form: `p-select` for the three FKs, `p-multiselect` (chip display) for job categories, `p-datepicker` (yyyy-MM-dd) for dates, `p-inputnumber` for numbers, `p-checkbox` for CanRepeat. Dates are converted ISO ↔ `Date` via `core/utils/date-only.ts`.

### Print / save as PDF (detail page, frontend only)
- `.actions` has a secondary button 「列印／存 PDF」 (`pi pi-print`), between 返回 and 編輯. Shown once the course is loaded; disabled while the publish status query is pending. Ctrl+P prints the same sheet and is not blocked.
- Opens `window.print()`. `document.title` is `{courseId} {title}` during the print (the default PDF file name), restored on `afterprint`.
- The sheet is `<section class="print-sheet">` in `course-detail.html`, hidden on screen and shown only in print. It lists only: partner, title, official title (when not blank), 課程代碼 (`courseId`), QR code (`CourseQr`, its download button and code title hidden in print; only when the course is confirmed public, so omitted while the status query is pending or after it fails), 時數, 定價 (`NT$`, thousands separator, no decimals), 點數, 允許重聽, and the text fields 課程目標, 適合對象, 先修條件, 課程大綱, 認證／考試, 教材 (each omitted when null or blank). Footer: 資料日期 (local date the course was loaded, not the print date, so it matches the printed price) and 「內容與價格以網站公告為準」.
- Never printed: 主代碼, 顯示順序, 科目代碼, 網址, 課程群組, 職類, 上架狀態, 上架/下架日期, 備註, 其他資訊.
- Page: while the detail page exists, a `<style>` with `@page { size: A4 portrait; margin: 0 }` is in `document.head` (so the browser header/footer with the internal URL is not printed). Removed on leaving. The 15mm top and bottom come from `thead`/`tfoot` spacer rows; left and right from cell padding. The table uses `table-layout: fixed` with `overflow-wrap: anywhere`, so long URLs wrap instead of being cut off. Print rules for the app shell (sidebar, top bar, toasts hidden) are in `app.scss`.
- Reminder (screen only, never printed), above the card: checking, unpublished (`狀態：{上架狀態}`), outside the schedule (`{上架日期}～{下架日期}`), or the status query failed. Public means `isPublished` and today (local date) inside the schedule, inclusive.
- Known limits: a user who changes the margin in the print dialog can bring back the URL; Ctrl+P while the status query is pending prints without a reminder on the sheet.

## Tests
- Backend: `CourseApiTests` (fake repository; keyword, n-n filter, null checkbox, create/update n-n, date validation, 404s, delete).
- Frontend: `course.service.spec`, `date-only.spec`, `course-list.spec`, `course-form.spec`, `course-detail.spec`.
- Not covered by automated tests: SQL 547 paths (no fake can raise SqlException), real-DB transactions.
