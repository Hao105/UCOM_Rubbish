# Feature Spec — CourseGroup（課程群組）

Sub-system: `course` · Menu: 課程管理 Course › 課程群組 CourseGroup · Table: `dbo.CourseGroup`

## Fields
| Column | Display | Type | Required | Notes |
|---|---|---|---|---|
| pkid | 主代碼 | smallint IDENTITY | — | read-only; assigned on create |
| Description | 描述 | nvarchar(100) | yes | LIKE filter |

## Relations
- Referenced by `Course.CourseGroup_pkid`; delete returns 409 while referenced (SQL 547).
- Lookup: `GET /api/lookups/course-groups` → `{ pkid, label }` (label = Description).

## API
GET all · POST query (keyword) · GET {pkid} · POST create (201) · PUT update (pkid in body) · DELETE {pkid}.

## Frontend
- Routes `/course-groups`, `/course-groups/new`, `/course-groups/:id`, `/course-groups/:id/edit`; sidebar under 課程管理 Course.

## Tests
- Backend: `CourseGroupApiTests` (fake repository).
- Frontend: service, list, form, detail specs.
