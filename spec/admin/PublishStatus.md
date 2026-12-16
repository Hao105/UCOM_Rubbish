# Feature Spec — PublishStatus（上架狀態）

Sub-system: `admin` · Menu: 系統管理 Admin › 上架狀態 PublishStatus · Table: `dbo.PublishStatus`

## Fields
| Column | Display | Type | Required | Notes |
|---|---|---|---|---|
| pkid | 主代碼 | tinyint | yes | No IDENTITY: caller supplies 0–255; read-only after create |
| Description | 上架狀態 | nvarchar(50) | yes | LIKE filter |
| IsDraft | 草稿 | bit | yes | checkbox; filter = true only |
| IsPublished | 已上架 | bit | yes | checkbox; filter = true only |
| IsDiscontinued | 停售 | bit | yes | checkbox; filter = true only |

## Relations
- Primary-Foreign: `Course.PublishStatus_pkid` → PublishStatus (delete blocked with 409 while referenced).
- Lookup: `GET /api/lookups/publish-statuses` → `{ pkid, label }` for Course's FK dropdown.

## API
| Method | Route | Notes |
|---|---|---|
| GET | `/api/publish-statuses` | all, by pkid |
| POST | `/api/publish-statuses/query` | keyword + flags |
| GET | `/api/publish-statuses/{pkid}` | 404 when missing |
| POST | `/api/publish-statuses` | 409 duplicate pkid; 400 bad pkid/description |
| PUT | `/api/publish-statuses` | pkid in body; 404 when missing |
| DELETE | `/api/publish-statuses/{pkid}` | 409 when referenced by Course |

## Frontend
- Routes: `/publish-statuses`, `/new`, `/:id`, `/:id/edit` (lazy, guarded).
- List: table + filter drawer; session keys `publish-status-list-filters`.
- Form: pkid editable only on create; description required (≤50).

## Tests
- Backend: `PublishStatusApiTests` (fake repository).
- Frontend: service, list, form, detail specs.
