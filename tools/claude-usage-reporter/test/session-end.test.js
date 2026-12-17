import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runSessionEnd } from '../src/session-end.js';
import { readQueue, writeQueue, appendLog } from '../src/config-store.js';

// Fake HTTP endpoint: `responses` is a queue of { status, json } replies, one per request.
function fakeApi(responses) {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null });
      const { status, json } = responses.shift();
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(json === undefined ? '' : JSON.stringify(json));
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({ seen, baseUrl: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }),
    ),
  );
}

// An endpoint that is already closed: every request is a connection error.
async function deadApi() {
  const api = await fakeApi([]);
  api.close();
  return api;
}

const hookInput = JSON.stringify({
  session_id: 'sess-1',
  transcript_path: 'C:\\t\\sess-1.jsonl',
  cwd: 'C:\\work\\my-app',
});

// 20:00 UTC on 2026-12-17 is 04:00 on 2026-12-18 in Taipei.
const transcriptWithUsage = [
  JSON.stringify({ timestamp: '2026-12-17T20:00:00Z', message: { model: 'claude-haiku-5-5', usage: { input_tokens: 10, cache_creation_input_tokens: 3, cache_read_input_tokens: 4, output_tokens: 2 } } }),
  JSON.stringify({ timestamp: '2026-12-17T20:05:00Z', message: { model: 'claude-haiku-5-5', usage: { input_tokens: 1, output_tokens: 1 } } }),
  JSON.stringify({ timestamp: '2026-12-17T20:06:00Z', message: { model: 'claude-haiku-5-5' } }),
].join('\n');

const usageRow = { usageDate: '2026-12-18', project: 'my-app', model: 'claude-haiku-5-5', inputTokens: 1, cacheWriteTokens: 0, cacheReadTokens: 0, outputTokens: 1 };
const queuedBatch = (sessionId) => ({ sessionId, rows: [usageRow] });

// Builds deps with an in-memory config, a fake transcript reader, and a queue file and log
// file in a fresh temporary directory (never the real home directory).
function makeDeps(api, { config = { apiBaseUrl: '', userId: 'alice', accessToken: 'old-token' }, transcript = transcriptWithUsage, credentials = null, queue = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'reporter-'));
  const queuePath = join(dir, 'queue.json');
  const logPath = join(dir, 'reporter.log');
  writeQueue(queuePath, queue);
  const state = { config: { ...config, apiBaseUrl: api.baseUrl }, saved: [], prompts: 0, queuePath, logPath };
  const deps = {
    readTranscript: () => transcript,
    resolveRoot: (cwd) => cwd,
    loadConfig: () => state.config,
    saveConfig: (c) => {
      state.saved.push(c);
      state.config = c;
    },
    promptCredentials: async () => {
      state.prompts += 1;
      return credentials;
    },
    loadQueue: () => readQueue(queuePath),
    saveQueue: (q) => writeQueue(queuePath, q),
    appendLog: (line) => appendLog(logPath, line),
  };
  return { deps, state };
}

function logText(state) {
  return existsSync(state.logPath) ? readFileSync(state.logPath, 'utf8') : '';
}

test('sends nothing when the transcript has no usage', async () => {
  const api = await fakeApi([]);
  try {
    const { deps } = makeDeps(api, { transcript: JSON.stringify({ timestamp: '2026-12-17T20:00:00Z', message: { model: 'x' } }) });
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, false);
    assert.equal(api.seen.length, 0);
  } finally {
    api.close();
  }
});

test('posts the session batch with the stored token in the Authorization header', async () => {
  const api = await fakeApi([{ status: 200, json: { rowsStored: 1, totalCostUsd: 0 } }]);
  try {
    const { deps } = makeDeps(api);
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, true);
    assert.equal(api.seen.length, 1);
    const [req] = api.seen;
    assert.equal(req.url, '/api/token-usage');
    assert.equal(req.headers.authorization, 'Bearer old-token');
    assert.deepEqual(req.body, {
      sessionId: 'sess-1',
      rows: [
        { usageDate: '2026-12-18', project: 'my-app', model: 'claude-haiku-5-5', inputTokens: 11, cacheWriteTokens: 3, cacheReadTokens: 4, outputTokens: 3 },
      ],
    });
  } finally {
    api.close();
  }
});

test('on 401 prompts for login, stores the new token and resends the batch once', async () => {
  const api = await fakeApi([
    { status: 401 },
    { status: 200, json: { userId: 'alice', userName: 'Alice', accessToken: 'new-token' } }, // login route
    { status: 200, json: { rowsStored: 1, totalCostUsd: 0 } },
  ]);
  try {
    const { deps, state } = makeDeps(api, { credentials: { userId: 'alice', password: 'pw-1' } });
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, true);
    assert.equal(state.prompts, 1);
    assert.deepEqual(api.seen.map((r) => r.url), ['/api/token-usage', '/api/Auth/login', '/api/token-usage']);
    assert.equal(api.seen[2].headers.authorization, 'Bearer new-token');
    assert.deepEqual(api.seen[2].body, api.seen[0].body);
    const saved = state.saved.at(-1);
    assert.equal(saved.accessToken, 'new-token');
    assert.equal(JSON.stringify(saved).includes('pw-1'), false);
  } finally {
    api.close();
  }
});

test('on 401 with no terminal to prompt on, reports the need to log in and sends nothing more', async () => {
  const api = await fakeApi([{ status: 401 }]);
  try {
    const { deps, state } = makeDeps(api, { credentials: null });
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, false);
    assert.match(result.error, /log in/i);
    assert.equal(api.seen.length, 1);
    assert.equal(state.saved.length, 0);
  } finally {
    api.close();
  }
});

test('a second 401 after re-login is reported, not retried again', async () => {
  const api = await fakeApi([
    { status: 401 },
    { status: 200, json: { userId: 'alice', userName: 'Alice', accessToken: 'new-token' } },
    { status: 401 },
  ]);
  try {
    const { deps, state } = makeDeps(api, { credentials: { userId: 'alice', password: 'pw-1' } });
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, false);
    assert.equal(api.seen.length, 3);
    assert.equal(state.prompts, 1);
  } finally {
    api.close();
  }
});

test('a 400 is reported as an error and not retried', async () => {
  const api = await fakeApi([{ status: 400, json: { message: 'no price for model x' } }]);
  try {
    const { deps } = makeDeps(api);
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, false);
    assert.match(result.error, /400/);
    assert.equal(api.seen.length, 1);
  } finally {
    api.close();
  }
});

test('a network error queues the batch for the next SessionEnd', async () => {
  const api = await deadApi();
  const { deps, state } = makeDeps(api);
  const result = await runSessionEnd(hookInput, deps);
  assert.equal(result.sent, false);
  const queued = readQueue(state.queuePath);
  assert.equal(queued.length, 1);
  assert.equal(queued[0].sessionId, 'sess-1');
  assert.deepEqual(queued[0].rows, [{ usageDate: '2026-12-18', project: 'my-app', model: 'claude-haiku-5-5', inputTokens: 11, cacheWriteTokens: 3, cacheReadTokens: 4, outputTokens: 3 }]);
});

test('a 5xx response queues the batch for the next SessionEnd', async () => {
  const api = await fakeApi([{ status: 503, json: { message: 'unavailable' } }]);
  try {
    const { deps, state } = makeDeps(api);
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, false);
    assert.deepEqual(readQueue(state.queuePath).map((b) => b.sessionId), ['sess-1']);
  } finally {
    api.close();
  }
});

test('queued batches are retried in order before the new batch is sent', async () => {
  const api = await fakeApi([{ status: 200, json: {} }, { status: 200, json: {} }, { status: 200, json: {} }]);
  try {
    const { deps, state } = makeDeps(api, { queue: [queuedBatch('old-1'), queuedBatch('old-2')] });
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, true);
    assert.deepEqual(api.seen.map((r) => r.body.sessionId), ['old-1', 'old-2', 'sess-1']);
    assert.deepEqual(readQueue(state.queuePath), []);
  } finally {
    api.close();
  }
});

test('an accepted retry is removed from the queue', async () => {
  const api = await fakeApi([{ status: 200, json: {} }, { status: 503 }]);
  try {
    const { deps, state } = makeDeps(api, { queue: [queuedBatch('old-1')] });
    await runSessionEnd(hookInput, deps);
    assert.deepEqual(readQueue(state.queuePath).map((b) => b.sessionId), ['sess-1']);
  } finally {
    api.close();
  }
});

test('a retry that fails with 5xx stays queued, and the new batch waits behind it', async () => {
  const api = await fakeApi([{ status: 503 }]);
  try {
    const { deps, state } = makeDeps(api, { queue: [queuedBatch('old-1')] });
    await runSessionEnd(hookInput, deps);
    assert.equal(api.seen.length, 1);
    assert.equal(api.seen[0].body.sessionId, 'old-1');
    assert.deepEqual(readQueue(state.queuePath).map((b) => b.sessionId), ['old-1', 'sess-1']);
  } finally {
    api.close();
  }
});

test('a 400 drops the batch and logs the reason', async () => {
  const api = await fakeApi([{ status: 400, json: { message: 'no price for model claude-haiku-5-5' } }]);
  try {
    const { deps, state } = makeDeps(api);
    const result = await runSessionEnd(hookInput, deps);
    assert.equal(result.sent, false);
    assert.match(result.error, /400/);
    assert.deepEqual(readQueue(state.queuePath), []);
    const log = logText(state);
    assert.match(log, /sess-1/);
    assert.match(log, /400/);
    assert.match(log, /no price for model claude-haiku-5-5/);
  } finally {
    api.close();
  }
});

test('the queue file and the log never contain the login token', async () => {
  const token = 'secret-token-123';
  const api = await fakeApi([{ status: 503 }, { status: 400, json: { message: `rejected ${token}` } }, { status: 400, json: { message: `rejected ${token}` } }]);
  try {
    const { deps, state } = makeDeps(api, { config: { apiBaseUrl: '', userId: 'alice', accessToken: token } });
    await runSessionEnd(hookInput, deps); // 503: queued
    assert.equal(readFileSync(state.queuePath, 'utf8').includes(token), false);
    await runSessionEnd(hookInput, deps); // queued batch rejected with 400: dropped and logged
    assert.equal(logText(state).includes(token), false);
    assert.equal(readFileSync(state.queuePath, 'utf8').includes(token), false);
  } finally {
    api.close();
  }
});

test('a 401 that is not recovered keeps the batch queued rather than dropping it', async () => {
  const api = await fakeApi([{ status: 401 }]);
  try {
    const { deps, state } = makeDeps(api, { credentials: null });
    const result = await runSessionEnd(hookInput, deps);
    assert.match(result.error, /log in/i);
    assert.deepEqual(readQueue(state.queuePath).map((b) => b.sessionId), ['sess-1']);
  } finally {
    api.close();
  }
});
