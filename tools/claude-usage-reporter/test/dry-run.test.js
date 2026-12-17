import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dryRunBatch } from '../src/dry-run.js';

const fixture = fileURLToPath(new URL('./fixtures/sample-session.jsonl', import.meta.url));

// The fixture has two models over two Taipei dates, and a message id that is written twice: it must count once.
test('dry run prints the rows the hook would queue, one per date, model and long-prompt flag', () => {
  const batch = dryRunBatch(fixture);

  assert.equal(batch.sessionId, 'sample-session');
  assert.deepEqual(
    batch.rows.map((r) => [r.usageDate, r.model, r.longPrompt]),
    [
      ['2026-03-01', 'model-a', false],
      ['2026-03-02', 'model-a', false],
      ['2026-03-02', 'model-b', false],
    ],
  );
});

test('dry run counts a repeated message id once', () => {
  const batch = dryRunBatch(fixture);
  const first = batch.rows.find((r) => r.usageDate === '2026-03-01');
  assert.equal(first.inputTokens, 110);
  assert.equal(first.outputTokens, 45);
});
