# claude-usage-reporter

Reports the token usage of each Claude Code session to the CMS API when the session ends. Needs Node 20 or later, with no packages to install. Behaviour is specified in `spec/usage/TokenUsage.md`.

## Set up

1. Set the API URL in `~/.cms-claude-usage/config.json`:

   ```json
   { "apiBaseUrl": "https://cms.example.com" }
   ```

   The `CMS_API_BASE_URL` environment variable overrides it.

2. Log in from a terminal with your CMS user ID and password. Only the token is stored, in the same file:

   ```
   node <repo>/tools/claude-usage-reporter/src/login.js
   ```

3. Nothing to add for the hook: `.claude/settings.json` in the repo already registers the `SessionEnd` hook, so every session that ends in this project reports. Do not also add it to `~/.claude/settings.json`, or each session is reported twice (the server ignores the repeat, but the queue grows).

   `SessionEnd` hooks get 1.5 seconds by default. The hook normally needs much less; the `timeout` in `.claude/settings.json` gives a slow machine more room.

## Check a transcript without sending it

```
node <repo>/tools/claude-usage-reporter/src/dry-run.js <transcript.jsonl> [cwd]
```

Prints the batch the hook would queue (session ID and one row per date, model and long-prompt flag). Nothing is queued, sent or logged in, and no config is needed. `test/fixtures/sample-session.jsonl` is a fixture with two models and a repeated message ID.

## When something goes wrong

Files are in `~/.cms-claude-usage`.

- **"Usage reports are waiting for your CMS login"**: the token is missing or has expired. Run the login command again. It also sends everything that was waiting.
- **Server down or offline**: batches wait in `queue/` and are sent at the next session end or login.
- **A batch was dropped**: the server rejected it as invalid (400). `reporter.log` has the reason. Once the cause is fixed, for example a missing model price, resume and end the session to report it again.

Batches are sent only under the user who was logged in when they were queued. Those queued before the first login go to the first user who logs in.

## What is counted

Each message counts once, with 5-minute and 1-hour cache writes kept apart. Messages whose prompt (input, cache reads and cache writes) is over 100,000 tokens go in separate `longPrompt` rows, because some models charge more for them.

The transcript fields the reporter reads, and where transcripts are on disk, are described in [docs/transcript-format.md](../../docs/transcript-format.md).

The server works out the cost from list prices. It does not model fast mode, the batch discount, the multiplier for US-only inference or server tool fees, so the cost can differ from your bill.

## Tests

```
node --test
```
