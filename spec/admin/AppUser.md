# Feature Spec — AppUser（使用者）

Sub-system: `auth` · Menu: 系統管理 Admin › 使用者 AppUser · Table: `dbo.AppUser` · Access: **Admin role only** (API and UI)

## Fields
| Column | Display | Type | Required | Notes |
|---|---|---|---|---|
| pkid | — | int IDENTITY | — | not used as key; not shown |
| UserId | 使用者代碼 | nvarchar(200) PK | yes (create) | primary key; read-only on edit |
| UserName | 名稱 | nvarchar(200) | yes | LIKE filter (with UserId) |
| IsActive | 啟用 | bit | yes (default true) | checkbox filter (unchecked = no filter) |
| PasswordUpdatedTime | 密碼更新時間 | datetime | — | read-only; set by server |
| PasswordHash | — | nvarchar(800) | — | **never exposed**: not in models, requests, responses or UI |

## Password rules
- `PasswordHash` never crosses the API boundary in either direction. It is absent from `AppUserRequest`, the response model, and every Angular model.
- **Create:** server reads `defaultPassword` from SysConfig `configKey='appConfig'` (JSON), stores `SHA256(defaultPassword)` and sets `PasswordUpdatedTime = now`. Any password-like property sent by the client is ignored.
- **Update:** never writes `PasswordHash` or `PasswordUpdatedTime`.
- **Reset:** done only by `POST api/Auth/reset-password` (see lab05 Step 5 / `spec/admin/AppUser.md` reset section).

## Relations
- `AppUserRole` (UserId, RoleId) — role assignment is **out of scope** for this scaffold; roles are managed outside this screen.
- Lookup: `GET /api/lookups/app-users` → `{ userId, userName }` (existing).

## API
Route `api/app-users` (does not clash with `api/Auth`). All actions `[Authorize(Roles = "Admin")]`.
GET all · POST query (keyword, isActive) · GET {userId} · POST create (201) · PUT update (UserId in body, 204/404) · DELETE {userId} (204/404/409).
Duplicate UserId on create → 409. Delete blocked by FK (547) → 409.

## Frontend
- Routes `/app-users`, `/app-users/new`, `/app-users/:id`, `/app-users/:id/edit`; sidebar under 系統管理 Admin (role-gated).
- String key: service encodes UserId in the path (`encodeURIComponent`).
- Form has exactly three controls: userId (disabled on edit), userName, isActive. No password control.

## Tests
- Backend: `AppUserApiTests` — no password/hash in responses, non-Admin → 403, anonymous → 401, create stores SHA256 of the default password, client password ignored, update keeps hash, 404s, delete.
- Frontend: `app-user.service.spec`, `app-user-list.spec`, `app-user-form.spec` (no password control), `app-user-detail.spec`.
- Not covered by automated tests: SQL 2627 / 547 paths (no fake can raise SqlException).
