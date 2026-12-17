import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';
import { readQueue, writeQueue, appendLog, defaultQueuePath, defaultLogPath } from '../src/config-store.js';

test('the queue and log default to a user-level folder outside the repository', () => {
  assert.ok(defaultQueuePath().startsWith(homedir()));
  assert.ok(defaultLogPath().startsWith(homedir()));
});

test('readQueue returns an empty list when no queue file exists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'queue-'));
  assert.deepEqual(readQueue(join(dir, 'queue.json')), []);
});

test('writeQueue creates missing folders and round-trips batches in order', () => {
  const dir = mkdtempSync(join(tmpdir(), 'queue-'));
  const path = join(dir, 'nested', 'queue.json');
  writeQueue(path, [{ sessionId: 'a', rows: [] }, { sessionId: 'b', rows: [] }]);
  assert.deepEqual(readQueue(path).map((b) => b.sessionId), ['a', 'b']);
});

test('appendLog appends one timestamped line per call', () => {
  const dir = mkdtempSync(join(tmpdir(), 'log-'));
  const path = join(dir, 'reporter.log');
  appendLog(path, 'first');
  appendLog(path, 'second');
  const lines = readFileSync(path, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^\S+ first$/);
  assert.match(lines[1], /second$/);
});
