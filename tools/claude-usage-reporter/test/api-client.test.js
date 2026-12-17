import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { submitBatch, login } from '../src/api-client.js';

// Fake HTTP endpoint on loopback. Records each request and replies with a canned response.
function fakeApi(respond) {
  const seen = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      seen.push({ method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null });
      const { status, json } = respond(req, seen.length);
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

const batch = {
  sessionId: 'abc-123',
  rows: [
    { usageDate: '2026-12-17', project: 'my-app', model: 'claude-haiku-5-5', longPrompt: false, inputTokens: 10, cacheWrite5mTokens: 0, cacheWrite1hTokens: 0, cacheReadTokens: 4, outputTokens: 2 },
  ],
};

test('submitBatch posts the batch with the bearer token and returns the status', async () => {
  const api = await fakeApi(() => ({ status: 200, json: { rowsStored: 1, totalCostUsd: 0.000123 } }));
  try {
    const result = await submitBatch({ apiBaseUrl: api.baseUrl, accessToken: 'tok-1', batch });
    assert.equal(result.status, 200);
    assert.deepEqual(result.body, { rowsStored: 1, totalCostUsd: 0.000123 });
    const [req] = api.seen;
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/api/token-usage');
    assert.equal(req.headers.authorization, 'Bearer tok-1');
    assert.deepEqual(req.body, batch);
  } finally {
    api.close();
  }
});

test('submitBatch reports 401 without throwing so the caller can re-login', async () => {
  const api = await fakeApi(() => ({ status: 401 }));
  try {
    const result = await submitBatch({ apiBaseUrl: api.baseUrl, accessToken: 'expired', batch });
    assert.equal(result.status, 401);
  } finally {
    api.close();
  }
});

test('login posts userId and password to the auth login route and returns the token', async () => {
  const api = await fakeApi(() => ({ status: 200, json: { userId: 'alice', userName: 'Alice', accessToken: 'fresh' } }));
  try {
    const token = await login({ apiBaseUrl: api.baseUrl, userId: 'alice', password: 'pw-123' });
    assert.equal(token.accessToken, 'fresh');
    assert.equal(token.userId, 'alice');
    const [req] = api.seen;
    assert.equal(req.method, 'POST');
    assert.equal(req.url, '/api/Auth/login');
    assert.deepEqual(req.body, { userId: 'alice', password: 'pw-123' });
  } finally {
    api.close();
  }
});

test('login throws on invalid credentials and never returns a token', async () => {
  const api = await fakeApi(() => ({ status: 401, json: { message: 'invalid credentials' } }));
  try {
    await assert.rejects(login({ apiBaseUrl: api.baseUrl, userId: 'alice', password: 'nope' }), /login failed/);
  } finally {
    api.close();
  }
});
