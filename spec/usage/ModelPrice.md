# Build Spec for ModelPrice
- database schema: `database/usage.sql`

---

## Summary

| Item | Detail |
|------|--------|
| Primary Key | Composite: `Model`, `EffectiveFrom`, `LongPrompt` (no IDENTITY pkid) |
| Foreign Keys | None |
| Required Fields | `Model`, `EffectiveFrom`, `LongPrompt`, `InputUsdPerMTok`, `CacheWrite5mUsdPerMTok`, `CacheWrite1hUsdPerMTok`, `CacheReadUsdPerMTok`, `OutputUsdPerMTok` |
| N-N Relationships | N/A |
| Primary-Foreign Links | `TokenUsageSession.Model` and `TokenUsage.Model` match by value, not FK |
| Query Filters | Internal only |
| Default Sort | `Model`, `EffectiveFrom` descending, `LongPrompt` |

## Localization

### Chinese Table Name

- ModelPrice: 模型單價
- Description: Historical USD prices per million tokens for each Claude model, by effective date.

### Chinese Column Names

- Model: 模型名稱
- EffectiveFrom: 生效日期
- LongPrompt: 長提示單價
- InputUsdPerMTok: 輸入單價（美元／百萬權杖）
- CacheWrite5mUsdPerMTok: 5 分鐘快取寫入單價（美元／百萬權杖）
- CacheWrite1hUsdPerMTok: 1 小時快取寫入單價（美元／百萬權杖）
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

- The standard price (`LongPrompt` = 0) applies to usage dated on or after its `EffectiveFrom` and before the next standard price's `EffectiveFrom` for the same model.
- A long-prompt price (`LongPrompt` = 1) replaces the standard price with the same `EffectiveFrom` for long-prompt usage. If that date has none, long-prompt usage pays the standard price, so a price change for such a model needs both rows. A long-prompt price without a standard price of the same date is never used.
- Prices are append-only: a change is a new row, never an edit of an existing row, so past costs stay fixed.
- A usage date with no effective standard price for its model is a `400` on submission, naming the model.
- Later prices are entered by an administrator. No public write path is in scope.

## Seed

`database/usage.sql` inserts the official first-party prices from https://platform.claude.com/docs/en/about-claude/pricing (fetched 2026-12-17), effective from 2026-11-17, with a `RowAudit` row for each. Running it again inserts only missing rows and never changes a price.

- Included: every model not retired on the fetch date, under the id Claude Code writes to its transcripts. Claude Opus 4.5 and Claude Haiku 4.5 have a row for the alias and one for the dated id.
- Not included: the limited-availability Mythos models, and retired models. Claude Sonnet 4.5 was retired on 2026-11-30, so a batch with its usage from before that date is a `400` until an administrator adds its price.

## Known limits

Cost is an estimate at list prices. These are not modelled:

- Fast mode prices.
- The batch processing discount.
- The multiplier for US-only inference.
- Server tool fees, such as web search charged per search.

## Special Column Notes

- Price columns are `decimal(12,6)`.
- `EffectiveFrom` is a `date` column, so the `DateOnly` type handler must be registered.
- RowAudit key: `Model|EffectiveFrom|LongPrompt`, the date as `yyyy-MM-dd` and the bit as `0` or `1`.

## Frontend Notes

N/A. Price entry is done through the database or a future admin screen, which is out of scope.
