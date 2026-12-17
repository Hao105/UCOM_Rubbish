# Build Spec for ModelPrice
- database schema: `database/usage.sql`

---

## Summary

| Item | Detail |
|------|--------|
| Primary Key | Composite: `Model`, `EffectiveFrom` (no IDENTITY pkid) |
| Foreign Keys | None |
| Required Fields | `Model`, `EffectiveFrom`, `InputUsdPerMTok`, `CacheWriteUsdPerMTok`, `CacheReadUsdPerMTok`, `OutputUsdPerMTok` |
| N-N Relationships | N/A |
| Primary-Foreign Links | `TokenUsageSession.Model` and `TokenUsage.Model` match by value, not FK |
| Query Filters | Internal only |
| Default Sort | `Model`, `EffectiveFrom` descending |

## Localization

### Chinese Table Name

- ModelPrice: 模型單價
- Description: Historical USD prices per million tokens for each Claude model, by effective date.

### Chinese Column Names

- Model: 模型名稱
- EffectiveFrom: 生效日期
- InputUsdPerMTok: 輸入單價（美元／百萬權杖）
- CacheWriteUsdPerMTok: 快取寫入單價（美元／百萬權杖）
- CacheReadUsdPerMTok: 快取讀取單價（美元／百萬權杖）
- OutputUsdPerMTok: 輸出單價（美元／百萬權杖）

---

## Required Fields

Required (NOT NULL): all columns.

Optional (nullable): none.

---

## Foreign Keys

N/A.

---

## Rules

- A price applies to usage dated on or after its `EffectiveFrom` and before the next price's `EffectiveFrom` for the same model.
- Prices are append-only: a change is a new row, never an edit of an existing row, so past costs stay fixed.
- A usage date with no effective price for its model is a `400` on submission, naming the model.
- Prices are entered by an administrator. No public write path is in scope.

## Special Column Notes

- Price columns are `decimal(12,6)`.
- `EffectiveFrom` is a `date` column, so the `DateOnly` type handler must be registered.

## Frontend Notes

N/A. Price entry is done through the database or a future admin screen, which is out of scope.
