import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, writeFileSync } from 'node:fs';
import { readConfig, writeConfig } from '../src/config-store.js';
import { enqueue, pendingEntries } from '../src/queue-store.js';
import { runLogin } from '../src/login.js';
import { fakeApi, tempPaths, storedText, batchOf } from '../test-support/helpers.js';

const PASSWORD = 'pw-secret-1';
const loginAs = (userId, password = PASSWORD) => async () => ({ userId, password });

function respond(request) {
  if (request.url !== '/api/Auth/login') return { status: 200 };
  if (request.body.password !== PASSWORD) return { status: 401 };
  return { status: 200, json: { userId: request.body.userId, userName: 'Name', accessToken: 'new-token' } };
}

async function setUp(run) {
  const api = await fakeApi(respond);
  const paths = tempPaths();
  writeConfig(paths.config, { apiBaseUrl: api.baseUrl });
  try {
    await run(api, paths);
  } finally {
    api.close();
  }
}

test('login stores the token, clears the notice and flushes the queue, including batches queued before any login', () =>
  setUp(async (api, paths) => {
    enqueue(paths, { userId: null, capturedAt: 1, batch: batchOf('early') });
    enqueue(paths, { userId: 'alice', capturedAt: 2, batch: batchOf('later') });
    writeFileSync(paths.notice, 'log in');

    const result = await runLogin({ paths, env: {}, promptCredentials: loginAs('alice') });

    assert.equal(result.ok, true);
    assert.deepEqual(readConfig(paths.config), { apiBaseUrl: api.baseUrl, userId: 'alice', accessToken: 'new-token' });
    assert.deepEqual(api.sessions(), ['early', 'later']);
    assert.equal(api.seen.at(-1).headers.authorization, 'Bearer new-token');
    assert.deepEqual(pendingEntries(paths), []);
    assert.equal(existsSync(paths.notice), false);
    assert.equal(storedText(paths.home).includes(PASSWORD), false);
  }));

test("login as another user leaves the first user's batches queued", () =>
  setUp(async (api, paths) => {
    enqueue(paths, { userId: 'alice', capturedAt: 1, batch: batchOf('alices') });
    await runLogin({ paths, env: {}, promptCredentials: loginAs('bob') });
    assert.deepEqual(api.sessions(), []);
    assert.deepEqual(pendingEntries(paths).map((e) => e.userId), ['alice']);
  }));

test('a failed login stores nothing and does not repeat the password', () =>
  setUp(async (api, paths) => {
    const result = await runLogin({ paths, env: {}, promptCredentials: loginAs('alice', 'wrong-pw') });
    assert.equal(result.ok, false);
    assert.match(result.message, /user id and password/);
    assert.equal(result.message.includes('wrong-pw'), false);
    assert.deepEqual(readConfig(paths.config), { apiBaseUrl: api.baseUrl });
  }));

test('login without an API URL, a terminal or a reachable server explains what is wrong', async () => {
  const paths = tempPaths();
  assert.match((await runLogin({ paths, env: {}, promptCredentials: loginAs('alice') })).message, /API URL/);
  const api = await fakeApi(respond);
  api.close();
  writeConfig(paths.config, { apiBaseUrl: api.baseUrl });
  assert.match((await runLogin({ paths, env: {}, promptCredentials: async () => null })).message, /terminal/);
  assert.match((await runLogin({ paths, env: {}, promptCredentials: loginAs('alice') })).message, /could not reach/);
});
