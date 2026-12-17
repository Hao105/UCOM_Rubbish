import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { runSessionEnd } from '../src/session-end.js';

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

// Builds deps with an in-memory config and a fake transcript file reader.
function makeDeps(api, { config = { apiBaseUrl: '', userId: 'alice', accessToken: 'old-token' }, transcript = transcriptWithUsage, credentials = null } = {}) {
  const state = { config: { ...config, apiBaseUrl: api.baseUrl }, saved: [], prompts: 0, logs: [] };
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
    log: (msg) => state.logs.push(msg),
  };
  return { deps, state };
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
