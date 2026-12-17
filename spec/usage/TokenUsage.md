# Spec: Agent Token Consumption Report

Table specs: `spec/usage/TokenUsage.md` (daily rollup), `spec/usage/TokenUsageSession.md` (per-session contribution), `spec/usage/ModelPrice.md` (price history).

---

## Problem Statement

The team has no record of how much Claude Code each developer uses. Token consumption and spend are invisible per person, per project, and per model, so cost cannot be tracked or allocated.

## Solution

When a Claude Code session on a developer's machine ends, a `SessionEnd` hook reads that session's transcript, totals token usage per Taipei calendar day and per model, and queues one batch, which a background sender posts to the CMS API. The API validates the batch, prices it with the model price in effect on each usage date, and stores it. The stored data is a per-session contribution table plus a daily rollup per user, date, project and model. Administrators can query the rollup.

## User Stories

1. As a developer, I want my Claude Code usage recorded automatically when a session ends, so that I don't have to do anything manually.
2. As a developer, I want the report to use my own login, so that usage is attributed to me and nobody else.
3. As a developer, I want to be told to run the login command when my token expires, with my reports kept until I do, so that reporting resumes without editing config files.
4. As a developer, I want a session that spans midnight to be split between the two Taipei dates, so that each day's usage is correct.
5. As a developer, I want subagent usage included, so that the total matches what the session actually consumed.
6. As a developer, I want a failed submission (offline, server error or expired login) kept locally and retried at my next session end or login, so that usage is not lost.
7. As a developer, I want a batch the server rejects as invalid to be dropped with a log entry, so that a bad batch doesn't block later sessions.
8. As a developer, I want the project name taken from my git repository, so that usage is grouped by project.
9. As a developer, I want a non-git folder to fall back to its folder name, so that it still gets a project name.
10. As a developer, I want resubmitting the same session to replace its earlier figures, so that a resumed session isn't double counted.
11. As an administrator, I want each day's usage per user, project and model stored as one row, so that totals are easy to read.
12. As an administrator, I want cost computed on the server from the price in effect on each usage date, so that results are consistent across machines.
13. As an administrator, I want to add a new model price with an effective date, so that future usage is priced correctly without changing past rows.
14. As an administrator, I want a clear error naming the model when a price is missing, so that I can add the price and ask the developer to resend.
15. As an administrator, I want to query usage by user, date range and project, so that I can review consumption.
16. As an administrator, I want every change to the usage tables recorded in the row audit log, so that changes can be traced.
17. As a developer, I want my cache read and cache write tokens counted separately, so that the cost matches what I'm billed.
18. As a developer, I want my usage to be visible only to me and to administrators, so that other developers can't see my consumption.
19. As an administrator, I want a batch with a negative count, a missing session ID, or no rows rejected, so that bad data never reaches the totals.
20. As an administrator, I want a batch dated too far in the past or future rejected, so that clock errors or stale data don't land in the wrong period.

## Implementation Decisions

### Modules

- **Session reporter (client hook)**: reads the ended session's transcript, groups usage by Taipei date and model, resolves the project name, queues the batch and starts the background sender. The sender posts queued batches; the login command stores the login token.
- **Token usage ingest service (API)**: validates a batch, prices it, and writes the session contribution and daily rollup in one transaction.
- **Price lookup**: returns the price row effective on a given date for a given model.
- **Token usage query service (API)**: admin-only filtered list over the daily rollup.

### Interfaces and contracts

- Submission endpoint: `POST` a batch containing a session ID and a list of rows. Each row has a usage date (`yyyy-MM-dd`, Taipei), project, model, input tokens, cache write tokens, cache read tokens and output tokens. Usage is authenticated with the developer's login JWT. The user ID is taken from the token claim and is never read from the body.
- Success returns the number of rows stored and the total cost in USD. Errors: `400` with a message naming the failing field or model; `401` when the token is missing or expired.
- Single-field rules are DataAnnotations, so their `400` is the standard validation problem body, with the field (for example `Rows[0].Project`) as the key in `errors`. The other rules return `{ message }`.
- Query endpoint: admin role only. Filters: user, usage date from/to (inclusive), project. Returns the daily rollup rows.
- Batch rules: at least one row; every count is a non-negative integer; session ID is required; project and model are not blank; session ID, project and model are at most 100, 200 and 100 characters (the column lengths; surrounding spaces are trimmed); usage date, project and model are unique within the batch, ignoring case; each usage date falls between Taipei today minus 30 days and Taipei today plus 1 day inclusive; each model must have a price row effective on that date.

### Data model

- **ModelPrice**: model name, effective-from date, and USD per million tokens for input, cache write, cache read and output. Price history is append-only: a new price is a new row with a later effective-from date.
- **TokenUsageSession**: one row per user, session, usage date, project and model. Stores the input, cache write, cache read and output token counts separately, and cost in USD (decimal 12,6). Primary key: user ID, session ID, usage date, project, model.
- **TokenUsage** (daily rollup): one row per user, usage date, project and model. Stores tokens in (the sum of input, cache write and cache read), cache write tokens, cache read tokens, tokens out, and cost in USD. Primary key: user ID, usage date, project, model. It can reach 1003 bytes, so it is nonclustered (limit 1700, against 900 for a clustered key); the clustered index is (usage date, user ID).
- Cost per row = sum over the four token types of (count × price per million ÷ 1,000,000), using the price effective on the row's usage date.

### Write behaviour

- A submission runs in one transaction: delete the session's existing contribution rows, insert the new rows, then recompute each affected daily row as the sum of all session contributions for that user, date, project and model.
- Every insert and update writes a row audit entry in the same transaction, per the project's cross-cutting rule. This is a known volume consideration: each submission produces audit rows in proportion to the number of rows in the batch.
- Submissions by the same user run one at a time: the transaction first takes an exclusive, transaction-owned `sp_getapplock` keyed by the user ID, before any read. This keeps the sums correct with `READ_COMMITTED_SNAPSHOT` on or off. A lock not granted within 15 seconds fails the request (`500`), and the client keeps the batch.
- The daily row is a stored table, not a view, so reads are simple and the audit record reflects the stored change.

### Client behaviour

- Trigger: the Claude Code `SessionEnd` hook. These hooks share a 1.5-second budget by default and may have no terminal, so the hook only writes the batch to the queue, starts a detached background sender and exits. It never prompts and never waits for the network.
- Dates are converted to Taipei time with a fixed +08:00 offset, so the server only validates the date string.
- Usage is counted from the session's main transcript and from every `.jsonl` file under `<transcript path without .jsonl>/subagents/`, where Claude Code writes subagent messages.
- A message is written on several lines that repeat its usage. Each message ID counts once per session, across all files, with the usage of its last line. Lines with the model `<synthetic>` and lines that cannot be parsed are skipped.
- Project name: the git repository root folder name; if the directory is not a git repository, the current working directory's folder name. Plain text, cut to 200 characters, no link to any project table.
- If the transcript has no usage, nothing is queued.
- The login token is stored in a user-level configuration file. Tokens and passwords are never written to the queue or the log.
- Login: `login.js` asks for the user ID and password in a terminal, stores the token, then sends the queue. When there is no token, or the server answers 401, the batch stays queued, the log says to run the login command, and the hook shows the same notice at session end.

Queue:

- One file per batch, written to a temporary file and renamed into place. The name holds a key for the user and session and the time the transcript was read, so sessions ending together never share a file and the newest report of a session supersedes the older ones.
- One sender runs at a time, oldest batch first. It records the capture time of the last accepted report of each session and discards an older report that turns up later, so an older report never replaces a newer accepted one.
- Each entry carries the user ID of the stored login and is sent only under that user. Entries queued before any login have no user. They are held until the first login and then belong to that user.

| Response | Batch | Rest of the queue |
|----------|-------|-------------------|
| 2xx | Removed | Continues |
| 400 | Dropped with a log line, because retrying will not succeed | Continues |
| 401 | Stays queued | Stops until login |
| Network error or timeout | Stays queued | Stops until the next session end |
| Any other status (3xx, 403, 404, 408, 429, 5xx) | Stays queued | Continues |

### Security

- No password or password hash is ever sent or returned.
- Usage reads are restricted to the admin role. The submission endpoint accepts only the caller's own user ID.
- No new authentication scheme or refresh endpoint is added.

### Chinese labels (for the admin list)

- Table names: 模型單價 (ModelPrice), 工作階段用量 (TokenUsageSession), 每日用量 (TokenUsage).

## Testing Decisions

### What makes a good test

- Test through the external interfaces only: the submission and query endpoints for the API, and the hook's input-to-batch behaviour for the client. Do not assert on internal SQL or service calls.
- Cover the money path with exact expected values, including the cache token rules and price selection by date.

### Modules to test

- **Token usage ingest (API)**: integration tests through the web application factory, using the in-memory fakes that the project already uses, with no database. Cover: a successful first submission; resubmitting the same session replaces its figures and does not double count; a session spanning two dates produces two daily rows; each validation rule returns 400; an unknown model returns 400 and names the model; the daily rollup equals the sum of session contributions; cost uses the price in effect on the usage date, including a case where a price changed between two dates; an audit entry is written for each insert and update.
- **Price lookup**: a unit test for picking the price effective on a date, including the boundary day a new price takes effect.
- **Token usage query (API)**: admin can query and filter by user, date range and project; a non-admin gets 403.
- **Session reporter (client)**: unit tests on fixture transcripts in the real file layout, with invented data: repeated message lines, subagent files, a message just before and just after Taipei midnight, malformed lines, and a transcript with no usage. Queue tests run against a local fake server and cover each row of the response table, user separation, superseded reports and senders running at the same time.

### Prior art

- Integration tests use the web application factory with in-memory fakes, as described in the project's test conventions.

## Out of Scope

- Refresh tokens or any new authentication scheme for the reporter.
- Clients other than Claude Code.
- A project table, or any link between a project and other CMS entities.
- Dashboards, charts, or the admin UI for the query. The query endpoint is the deliverable.
- Currency conversion. Cost is stored in USD only.
- Retention or archiving policy for the audit and usage tables.

## Further Notes

- The `SessionEnd` payload fields (session ID and transcript path) and the transcript's usage format were verified in December 2026: the payload and the time budget against https://code.claude.com/docs/en/hooks, the transcript format against real transcripts, because it is not documented.
- Known gap: a forked session can copy earlier messages into a new transcript. Message IDs are only compared within one session, so the copied messages are counted in both sessions.
- Cache write and cache read prices are required in the price table, because the cost depends on them separately.
- Database schema lives in `database/usage.sql`, which is written during implementation. Field names follow the table specs in this folder.
