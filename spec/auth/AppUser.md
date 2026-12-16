# Build Spec for AppUser
- database schema: `.\database\auth.sql` (same table also defined in `admin.sql`)

---

## Summary

`AppUser` stores the accounts that can use the CMS. Each user holds zero or more roles through `AppUserRole`. `PasswordHash` is managed only by the backend.

| Item | Detail |
|------|--------|
| Primary Key | `UserId` nvarchar(200). `pkid` int IDENTITY is used in routes, same as AppRole |
| Foreign Keys | N/A |
| Required Fields | `UserId`, `UserName`, `IsActive` (`PasswordHash` is NOT NULL but set by the backend) |
| N-N Relationships | `AppUserRole` (AppUser ↔ AppRole) |
| Primary-Foreign Links | N/A (`AppUserRole` is the only referencing table; handled as N-N) |
| Query Filters | keyword (UserId, UserName), IsActive, RoleId, PasswordUpdatedTime range |
| Default Sort | `UserId ASC` |

---

## Localization

### Chinese Table Name

- AppUser: 使用者
- Description: 系統使用者帳號

### Chinese Column Names

- pkid: 主代碼
- UserId: 使用者代碼
- UserName: 使用者名稱
- IsActive: 啟用
- PasswordUpdatedTime: 密碼更新時間
- AppUserRole: 角色
- PasswordHash: no label (never shown)

---

## Required Fields

Required from the caller: `UserId`, `UserName`, `IsActive` (default true)

Set by the backend: `PasswordHash`

Optional (nullable): `PasswordUpdatedTime` (read-only, not accepted from the caller)

---

## PasswordHash Rules

1. `PasswordHash` never leaves the backend. It is absent from `AppUser`, `AppUserRequest`, `AppUserQuery`, every SELECT that feeds a response, and all Angular models.
2. **Create**: read `SysConfig.configValue` where `configKey = 'appConfig'`, parse it as JSON, take the `defaultPassword` string, hash it and store the result.
   - Hash: SHA-256 over the UTF-8 bytes, stored as 64 lowercase hex characters. This matches the format of the existing row in the database.
   - `PasswordUpdatedTime` is stored as NULL, meaning the user still has the default password.
   - If the config row, the JSON or a non-empty `defaultPassword` is missing, nothing is inserted and the API returns 500 with a message naming the missing setting. The password itself is never logged or returned.
3. **Update**: the UPDATE statement does not include `PasswordHash` or `PasswordUpdatedTime`.
4. **Reset password**: not part of this build. The API has no authentication yet, so a reset endpoint would let any caller set any account, including Admin, to the default password. Add it together with authentication.

> Security note: unsalted SHA-256 is fast to brute-force, and all users on the default password share the same hash. It is used here as required. A salted slow hash (e.g. ASP.NET Core `PasswordHasher`) is recommended when login is built.

---

## Foreign Keys

N/A

---

## Foreign-Primary Links

N/A for FK columns. In the detail page each role chip links to `/app-roles/{role.pkid}`.

---

## Primary-Foreign Links

N/A

---

## N-N Relationships

### AppUser ↔ AppRole via `AppUserRole`

- Junction columns: `UserId` → `AppUser.UserId`, `RoleId` → `AppRole.RoleId`
- Lookup: `GET /api/lookups/app-roles`, option label `RoleName (RoleId)`, ordered by `RoleId`
- **List**: role count (`RoleCount`)
- **Detail**: chips `RoleName (RoleId)`
- **Form**: `p-multiselect` with chips
- Request field: `RoleIds: List<string>`
- Save: delete the user's `AppUserRole` rows, then insert the submitted ones, in one transaction

The AppRole form edits the same junction table from the other side. The last save wins.

---

## Query Filters

`POST /api/app-users/query` accepts:

- **keyword**: LIKE on `UserId`, `UserName`
- **isActive**: bool?, null = no filter
- **roleId**: string?, users that hold this role (`EXISTS` on `AppUserRole`)
- **passwordUpdatedFrom / passwordUpdatedTo**: DateOnly?, both inclusive. Implemented as `>= From` and `< To + 1 day` so the whole end day is included. Rows with NULL are excluded when either is set.

`PasswordHash` is not searchable.

---

## Lookup Endpoints Required

| Route | Status | Returns |
|-------|--------|---------|
| `GET /api/lookups/app-roles` | New | `{ pkid, roleId, roleName }` ordered by `RoleId` |
| `GET /api/lookups/app-users` | Exists | Used by the AppRole form; unchanged |

---

## API Endpoints

| Method | Route | Notes |
|--------|-------|-------|
| `GET` | `/api/app-users` | List all, ordered by `UserId` |
| `POST` | `/api/app-users/query` | Filtered query (body: `AppUserQuery`) |
| `GET` | `/api/app-users/{id:int}` | Get by pkid, includes roles; 404 when missing |
| `POST` | `/api/app-users` | Create; 201 with `{ pkid }`; 409 when `UserId` exists; 500 when the default password is not configured |
| `PUT` | `/api/app-users` | Update, pkid from body; 204, or 404 when missing. `UserId` is not changed |
| `DELETE` | `/api/app-users/{id:int}` | Delete the user and their `AppUserRole` rows; 204, or 404 when missing |

Auth: none, same as the existing controllers.

---

## Backend Notes

### Models

```csharp
public class AppUser
{
    public int Pkid { get; set; }
    public string UserId { get; set; } = "";
    public string UserName { get; set; } = "";
    public bool IsActive { get; set; }
    public DateTime? PasswordUpdatedTime { get; set; }
    public int RoleCount { get; set; }
    public List<RoleLookup> Roles { get; set; } = [];   // populated on GET by pkid
}

public class RoleLookup
{
    public int Pkid { get; set; }
    public string RoleId { get; set; } = "";
    public string RoleName { get; set; } = "";
}

public class AppUserRequest
{
    public int Pkid { get; set; }
    [Required, StringLength(200)] public string UserId { get; set; } = "";
    [Required, StringLength(200)] public string UserName { get; set; } = "";
    public bool IsActive { get; set; } = true;
    public List<string> RoleIds { get; set; } = [];
}

public class AppUserQuery
{
    public string? Keyword { get; set; }
    public bool? IsActive { get; set; }
    public string? RoleId { get; set; }
    public DateOnly? PasswordUpdatedFrom { get; set; }
    public DateOnly? PasswordUpdatedTo { get; set; }
}
```

### SQL — SELECT

```sql
SELECT u.pkid, u.UserId, u.UserName, u.IsActive, u.PasswordUpdatedTime,
       (SELECT COUNT(*) FROM AppUserRole ur WHERE ur.UserId = u.UserId) AS RoleCount
FROM AppUser u
ORDER BY u.UserId
```

### SQL — INSERT

```sql
SELECT configValue FROM SysConfig WHERE configKey = 'appConfig';

INSERT INTO AppUser (UserId, UserName, IsActive, PasswordHash)
VALUES (@UserId, @UserName, @IsActive, @PasswordHash);
SELECT CAST(SCOPE_IDENTITY() AS int);
```

### SQL — UPDATE

```sql
UPDATE AppUser SET UserName = @UserName, IsActive = @IsActive WHERE pkid = @Pkid
```

### SQL — DELETE

```sql
DELETE FROM AppUserRole WHERE UserId = @userId;
DELETE FROM AppUser WHERE pkid = @pkid;
```

### N-N Sync Pattern

```sql
DELETE FROM AppUserRole WHERE UserId = @userId;
INSERT INTO AppUserRole (UserId, RoleId) VALUES (@UserId, @RoleId);  -- per submitted role
```

### Special Column Notes

- `UserId` is the clustered PK and is referenced by `AppUserRole`, so it is fixed after create.
- Hashing and config parsing live in a small `DefaultPassword` helper so they can be unit tested without a database.
- RowAudit: this repo has no `RowAuditWriter` or `RowAuditBadgeComponent`, so audit logging is omitted, as in the existing features.

---

## Frontend Notes

### Routes

| Route | Component |
|-------|-----------|
| `/app-users` | `AppUserList` |
| `/app-users/new` | `AppUserForm` |
| `/app-users/:id` | `AppUserDetail` |
| `/app-users/:id/edit` | `AppUserForm` |

### Angular Models

```ts
export interface RoleLookup { pkid: number; roleId: string; roleName: string; }

export interface AppUser {
  pkid: number;
  userId: string;
  userName: string;
  isActive: boolean;
  passwordUpdatedTime: string | null;
  roleCount: number;
  roles: RoleLookup[];
}

export interface AppUserRequest {
  pkid: number;
  userId: string;
  userName: string;
  isActive: boolean;
  roleIds: string[];
}

export interface AppUserQuery {
  keyword: string | null;
  isActive: boolean | null;
  roleId: string | null;
  passwordUpdatedFrom: string | null;
  passwordUpdatedTo: string | null;
}
```

### List

Columns: 主代碼, 使用者代碼, 使用者名稱, 啟用 (✓ / —), 角色數, 密碼更新時間, 操作 (檢視 / 編輯 / 刪除)

Filter drawer: 關鍵字 (text), 啟用 (不限 / 是 / 否), 角色 (`p-select`), 密碼更新日期 起 / 迄 (`p-datepicker`)

Default sort: `userId` ascending

### Form

| Field | Control | Notes |
|-------|---------|-------|
| 使用者代碼 * | text | max 200; read-only on edit |
| 使用者名稱 * | text | max 200 |
| 啟用 | `p-toggleswitch` | default on |
| 角色 | `p-multiselect` | chips, filter |

No password field. On new, show the hint 「新使用者將使用系統預設密碼」.

### Delete Confirmation Message

```
確定要刪除主代碼 <b>${item.pkid}</b>「${item.userId}」？
```

`userId` is HTML-escaped.

### Session Storage Keys

| Key | Contents |
|-----|----------|
| `app-user-list-filters` | Last query filter values |
| `app-user-list-sort` | `{ sortField, sortOrder }` |
| `app-user-list-page` | `{ first, rows }` |

### Date Handling

- `passwordUpdatedTime` is displayed with `+ 'Z'` per the template, as `yyyy-MM-dd HH:mm`; NULL shows 「—」. Whatever later writes this column must store UTC.
- Filter dates are serialized from local date parts.

### Sub-panels (edit mode only)

N/A

---

## Sidebar Placement

Existing group **系統管理 Admin**: `使用者 AppUser`, icon `pi pi-users`, route `/app-users`, placed before 角色 AppRole.

---

## Tests

Backend (xUnit, fake repository as in the existing tests):
- list, query, get found / 404, create 201 / 409 / 400, update 204 / 404, delete 204 / 404
- no response contains `passwordHash`, and a `passwordHash` sent in a request has no effect
- `DefaultPassword`: known SHA-256 vector in lowercase hex; missing row, invalid JSON, missing or empty property
- create returns 500 with a message when the default password is not configured

Frontend (Karma + Jasmine):
- service: URL and verb for each method
- list: renders rows, filter, saved state, delete confirmation
- detail: renders user and roles, not-found message
- form: required fields, `userId` read-only on edit, request contains no password field

---

## Files to Create / Modify

| Layer | File | Action |
|-------|------|--------|
| API | `src/CMS.API/Models/AppUser.cs`, `AppUserRequest.cs`, `AppUserQuery.cs` | create |
| API | `src/CMS.API/Repositories/IAppUserRepository.cs`, `AppUserRepository.cs` | create |
| API | `src/CMS.API/Data/DefaultPassword.cs` | create |
| API | `src/CMS.API/Controllers/AppUsersController.cs` | create |
| API | `src/CMS.API/Controllers/LookupsController.cs`, `Repositories/LookupRepository.cs` | modify: `app-roles` lookup |
| API | `src/CMS.API/Program.cs` | modify: DI registration |
| API test | `src/CMS.API.Tests/AppUsersApiTests.cs`, `FakeAppUserRepository.cs`, `DefaultPasswordTests.cs` | create |
| NG | `src/CMS.NG/src/app/core/models/app-user.model.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/app-user.service.ts`, `app-user.service.spec.ts` | create |
| NG | `src/CMS.NG/src/app/core/services/lookup.service.ts` | modify: `appRoles()` |
| NG | `src/CMS.NG/src/app/features/app-users/app-user-{list,detail,form}/*` | create (ts/html/scss/spec) |
| NG | `src/CMS.NG/src/app/app.routes.ts`, `app.ts` | modify: routes and sidebar |
