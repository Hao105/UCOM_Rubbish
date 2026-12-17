# Cross-cutting conventions (RowAudit, error handling; lab06)

Applies to every entity, including ones scaffolded with `/crud`.

## Row Audit

**Table** `RowAudit` (already in `database/admin.sql`): `pkid` IDENTITY, `TableName`, `UserName`, `PrimaryKeyValues`, `ActionType` (`Insert|Update|Delete`), `ActionDesc` varchar(1000), `DateTime`. Never insert `pkid`.

**Writer** `Services/RowAuditWriter.cs` (`IRowAuditWriter`): `LogInsertAsync`, `LogUpdateAsync`, `LogDeleteAsync`, each taking `(conn, tx, tableName, entity)`. Pass the repository's own connection and transaction, so an audit row commits or rolls back with its change. Pure rules (reflection, diff, truncation, user name) are in `Services/RowAuditRules.cs`.

**Rules**
- `PrimaryKeyValues` = the entity's `Pkid` as a string. An entity with a composite key and no `Pkid` implements `IRowAuditKey` instead:
  - `AuditKey()` joins the key columns with `|`, in primary key order, dates as `yyyy-MM-dd` and bits as `0` or `1`. `TokenUsageSession`: `UserId|SessionId|UsageDate|Project|Model|LongPrompt`. `TokenUsage`: `UserId|UsageDate|Project|Model`. `ModelPrice` (written only by the seed in `database/usage.sql`): `Model|EffectiveFrom|LongPrompt`.
  - The column holds 100 characters. A longer key is stored as its first 83 characters, `#`, and the first 16 hex digits of the SHA-256 of the full key (UTF-8), so keys that differ only in the cut part stay distinct. To find a long key, compute the same value with `RowAuditRules.PrimaryKeyValue`.
- `UserName` = JWT `userName` claim; `system` when there is no authenticated user.
- `ActionDesc` for Insert and Delete = the first string property in declaration order (for example `Title`, `Name`, `RoleId`).
- `RoleMenuItem` grants: the first string property is the computed `RoleMenuGrant.ActionDesc`, e.g. `Admin: 角色 AppRole`. Keep it first; `FirstStringValue_ForRoleMenuGrant_NamesTheRoleAndTheMenuItem` guards this, and `database/menu.sql` writes the same format.
- `ActionDesc` for Update = comma-separated names of changed scalar properties. Collections (n-n lists) are skipped. No change means no row.
- `ActionDesc` is truncated to 1000 characters.

**Repository pattern** (one transaction, `conn.Open()` then `BeginTransaction()`):
- Insert: insert, reload the row inside the transaction, `LogInsertAsync`, commit.
- Update: load `before` inside the transaction (missing → `false`), update (0 rows → `false`), reload `after`, `LogUpdateAsync`, commit.
- Delete: load `before`, delete (0 rows → `false`), `LogDeleteAsync`, commit.
- Derived rows with no caller to return `false` to (the `TokenUsage` rollup): a 0-row update or delete throws, so the whole transaction rolls back.
- A failing write (for example SQL 547) throws before commit, so no audit row survives.
- The reload query must not select secret columns. AppUser's `SelectSql` omits `PasswordHash`, so the audit can never capture it.

**Read API** `GET api/rowaudit?tableName={T}&pkid={id}` returns `RowAuditItem[]` (`dateTime`, `userName`, `actionType`, `actionDesc`), newest first.

**Frontend badge** `shared/row-audit-badge/` (`<app-row-audit-badge>`):
- Inputs: `tableName` (required) and `pkid`. Pass `0`, `null` or `undefined` for an unsaved record: no request is made and it shows "no history".
- Shows the latest change inline. Clicking opens a `p-dialog` with the full trail.
- Place it as the first child of the page's `.actions` div (the header toolbar in this codebase; there is no `p-toolbar`).
- Exception: the Menu authorization page has no badge. It is keyed by role and edits many `RoleMenuItem` rows, so there is no single `pkid` to show. Its inserts and deletes are still audited under `TableName = 'RoleMenuItem'`.
- Page specs must provide `provideRowAuditStub()` from `row-audit-badge.test-helpers.ts`, because the badge needs `RowAuditService`.

## Error handling

- `Middleware/ExceptionHandlingMiddleware.cs` is the outermost middleware. It logs the full exception server-side and returns `500 { "message": "An unexpected error occurred." }`.
- Do not add try/catch for unexpected errors in controllers. Keep the meaningful responses: 400 (validation), 401, 403, 404 and 409 (SQL 547 / 2601 / 2627).
- Angular: `core/auth/auth.interceptor.ts` shows any 5xx as a `p-toast` error using the server's `message`. A 401 still clears the session and redirects to `/login`.

## Known gaps (this branch)

- `AuthRepository` password changes and resets are not audited (they are not CRUD Insert/Update/Delete).
- `FeaturedPromoItem` ActionDesc for Insert/Delete is the first string property, which is `Topic` (declared before `TrainingCenterName` in `FeaturedPromoItem.cs`). `FirstStringValue_ForFeaturedPromoItem_IsTopic_NotTrainingCenterName` guards this. Keep `Topic` first if the model changes.
- The test suite uses fakes and has no database. The audit SQL was verified against the real `CMS` database: Partner (Insert, Update with changed columns, no-op update, Delete), CourseGroup (rollback after an FK failure), and FeaturedPromoItem (Insert, duplicate-slot rollback, Update, no-op update, Delete). Re-run those checks after changing the audit SQL.
