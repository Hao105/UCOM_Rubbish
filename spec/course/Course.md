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

## Tests
- Backend: `CourseApiTests` (fake repository; keyword, n-n filter, null checkbox, create/update n-n, date validation, 404s, delete).
- Frontend: `course.service.spec`, `date-only.spec`, `course-list.spec`, `course-form.spec`, `course-detail.spec`.
- Not covered by automated tests: SQL 547 paths (no fake can raise SqlException), real-DB transactions.
