# Feature Spec — Partner（原廠）

Sub-system: `course` · Menu: 課程管理 Course › 原廠 Partner · Table: `dbo.Partner`

## Fields
| Column | Display | Type | Required | Notes |
|---|---|---|---|---|
| pkid | 主代碼 | smallint IDENTITY | — | read-only; assigned on create |
| Name | 名稱 | nvarchar(50) | yes | LIKE filter |
| AppKey | AppKey | varchar(10) | yes | LIKE filter |
| NameOnPartnerMenu | 選單名稱 | nvarchar(200) | yes | LIKE filter |
| NameOnCourseDetailPage | 課程頁名稱 | nvarchar(50) | yes | LIKE filter |
| DisplayOrder | 顯示順序 | int | yes | default sort |
| ImageFilename | 圖檔 | varchar(50) | no | |

## Relations
- Primary-Foreign: `Course.Partner_pkid`, `Certification.Partner_pkid`, `PartnerCourseGroup.Partner_pkid` (delete blocked with 409 while referenced).
- Lookup: `GET /api/lookups/partners` → `{ pkid, label }` (label = Name).

## API
GET all · POST query (keyword) · GET {pkid} · POST · PUT (pkid in body) · DELETE {pkid}. Default sort: DisplayOrder, pkid.

## Frontend
- Routes `/partners`, `/new`, `/:id`, `/:id/edit`; sidebar under 課程管理 Course.
- List filter: single keyword. Session keys `partner-list-filters`.

## Tests
- Backend: `PartnerApiTests` (fake repository, IDENTITY pkid assigned by fake).
- Frontend: service, list, form, detail specs.
