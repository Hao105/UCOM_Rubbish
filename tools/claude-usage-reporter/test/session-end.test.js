import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSessionEnd } from '../src/session-end.js';
import { pendingEntries } from '../src/queue-store.js';
import { tempPaths } from '../test-support/helpers.js';

const hookInput = JSON.stringify({ session_id: 'sess-1', transcript_path: 'C:\\t\\sess-1.jsonl', cwd: 'C:\\work\\my-app' });

// 20:00 UTC on 2026-12-17 is 04:00 on 2026-12-18 in Taipei.
const withUsage = JSON.stringify({
  timestamp: '2026-12-17T20:00:00Z',
  message: { id: 'm1', model: 'model-a', usage: { input_tokens: 10, cache_creation_input_tokens: 3, cache_read_input_tokens: 4, output_tokens: 2 } },
});

function setUp({ config = { apiBaseUrl: 'http://x', userId: 'alice', accessToken: 'tok' }, transcripts = [withUsage] } = {}) {
  const paths = tempPaths();
  const started = [];
  const deps = {
    paths,
    config,
    now: () => 1000,
    readTranscripts: () => transcripts,
    resolveRoot: (cwd) => cwd,
    startSender: () => started.push(pendingEntries(paths).map((e) => e.batch.sessionId)),
  };
  return { paths, started, deps };
}

test('the batch is in the queue, tagged with the logged-in user, before the sender starts', () => {
  const { paths, started, deps } = setUp();
  runSessionEnd(hookInput, deps);
  assert.deepEqual(started, [['sess-1']]);
  const [entry] = pendingEntries(paths);
  assert.equal(entry.userId, 'alice');
  assert.deepEqual(entry.batch, {
    sessionId: 'sess-1',
    rows: [{ usageDate: '2026-12-18', project: 'my-app', model: 'model-a', longPrompt: false, inputTokens: 10, cacheWrite5mTokens: 3, cacheWrite1hTokens: 0, cacheReadTokens: 4, outputTokens: 2 }],
  });
});

test('a session with no usage queues nothing and starts no sender', () => {
  const { paths, started, deps } = setUp({ transcripts: [] });
  runSessionEnd(hookInput, deps);
  assert.deepEqual(pendingEntries(paths), []);
  assert.deepEqual(started, []);
});

test('a session with no usage still retries batches that are waiting', () => {
  const { paths, started, deps } = setUp();
  runSessionEnd(hookInput, deps);
  runSessionEnd(hookInput, { ...deps, readTranscripts: () => [] });
  assert.equal(started.length, 2);
  assert.equal(pendingEntries(paths).length, 1);
});

test('before any login the batch is queued with no user', () => {
  const { paths, deps } = setUp({ config: {} });
  runSessionEnd(hookInput, deps);
  assert.equal(pendingEntries(paths)[0].userId, null);
});
