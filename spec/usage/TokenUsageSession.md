# Build Spec for TokenUsageSession
- database schema: `database/usage.sql`

---

## Summary

| Item | Detail |
|------|--------|
| Primary Key | Composite, nonclustered: `UserId`, `SessionId`, `UsageDate`, `Project`, `Model`, `LongPrompt` (no IDENTITY pkid). The same session ID under two users is two independent sessions |
| Foreign Keys | None (`UserId` is a plain value taken from the token; `Model` matches `ModelPrice.Model` by application lookup, not a FK) |
| Required Fields | `SessionId`, `UserId`, `UsageDate`, `Project`, `Model`, `LongPrompt`, `InputTokens`, `CacheWrite5mTokens`, `CacheWrite1hTokens`, `CacheReadTokens`, `OutputTokens`, `CostUsd` |
| N-N Relationships | N/A |
| Primary-Foreign Links | N/A |
| Query Filters | Internal only; not exposed. Rollup is queried through `TokenUsage` |
| Default Sort | `UsageDate`, `UserId`, `Project`, `Model`, `LongPrompt` |

## Localization

### Chinese Table Name

- TokenUsageSession: 工作階段用量
- Description: Token usage contributed by one Claude Code session, per Taipei date, project and model, with long-prompt usage in its own row.

### Chinese Column Names

- UserId: 使用者代碼
- SessionId: 工作階段代碼
- UsageDate: 用量日期
- Project: 專案名稱
- Model: 模型名稱
- LongPrompt: 是否為長提示
- InputTokens: 輸入權杖數
- CacheWrite5mTokens: 5 分鐘快取寫入權杖數
- CacheWrite1hTokens: 1 小時快取寫入權杖數
- CacheReadTokens: 快取讀取權杖數
- OutputTokens: 輸出權杖數
- CostUsd: 費用（美元）

---

## Required Fields

Required (NOT NULL):
- UserId (nvarchar(200))
- SessionId (nvarchar(100))
- UsageDate (date)
- Project (nvarchar(200))
- Model (nvarchar(100))
- LongPrompt (bit)
- InputTokens (bigint)
- CacheWrite5mTokens (bigint)
- CacheWrite1hTokens (bigint)
- CacheReadTokens (bigint)
- OutputTokens (bigint)
- CostUsd (decimal(12,6))

Optional (nullable): none.

---

## Foreign Keys

N/A. `UserId` matches `AppUser.UserId` by value from the token claim. The link is not enforced by a foreign key, so a session can be recorded even if the user record is later changed.

---

## Foreign-Primary Links

N/A.

## Primary-Foreign Links

N/A.

## N-N Relationships

N/A.

## Query Filters

Not exposed directly. Reads go through the daily `TokenUsage` query.

## Lookup Endpoints Required

N/A.

## API Endpoints

Written through the batch submission endpoint defined in `spec/usage/TokenUsage.md`. No direct endpoints.

## Backend Notes

### Write rule

- For a submission, take the per-user lock (see `TokenUsage.md`, Write behaviour), delete all rows with the same `UserId` and `SessionId`, then insert the new rows, in one transaction.
- Every insert and delete writes a row audit entry in the same transaction.

### SQL — SELECT

- Used internally to recompute the daily rollup: sum the five token counts and cost grouped by `UserId`, `UsageDate`, `Project`, `Model` across all sessions, standard and long-prompt rows together.

### SQL — INSERT

Writable columns: all required fields above. No computed columns.

### SQL — UPDATE

Not used. Changes happen by delete and re-insert within a submission.

### Indexes

- The primary key can reach 1204 bytes, over the 900-byte limit of a clustered key, so it is nonclustered (limit 1700).
- The clustered index is (`UserId`, `UsageDate`), which supports the daily sum.

### Special Column Notes

- `UsageDate` is a `date` column, so the `DateOnly` type handler must be registered.
- `CostUsd` is `decimal(12,6)`, so cost is never rounded to zero for small sessions.
- Token counts are `bigint` to avoid overflow on long sessions.

## Frontend Notes

N/A. No admin screen is in scope for this table.
