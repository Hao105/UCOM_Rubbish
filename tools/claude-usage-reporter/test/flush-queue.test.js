import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { writeConfig } from '../src/config-store.js';
import { enqueue, pendingEntries } from '../src/queue-store.js';
import { flushQueue } from '../src/flush-queue.js';
import { fakeApi, tempPaths, logText, storedText, batchOf } from '../test-support/helpers.js';

const TOKEN = 'secret-token-123';

// Queues `batches` as alice's, captured 1 ms apart from 1000 on, and returns the paths.
function setUp(api, batches, config = { userId: 'alice', accessToken: TOKEN }) {
  const paths = tempPaths();
  writeConfig(paths.config, { apiBaseUrl: api.baseUrl, ...config });
  batches.forEach((batch, i) => enqueue(paths, { userId: 'alice', capturedAt: 1000 + i, batch }));
  return paths;
}
const queued = (paths) => pendingEntries(paths).map((e) => e.batch.sessionId);

async function withApi(respond, run) {
  const api = await fakeApi(respond);
  try {
    await run(api);
  } finally {
    api.close();
  }
}

test('accepted batches are sent oldest first with the stored token and leave the queue', () =>
  withApi(() => ({ status: 200, json: {} }), async (api) => {
    const paths = setUp(api, [batchOf('s1'), batchOf('s2')]);
    const result = await flushQueue(paths);
    assert.deepEqual(api.sessions(), ['s1', 's2']);
    assert.equal(api.seen[0].headers.authorization, `Bearer ${TOKEN}`);
    assert.deepEqual(api.seen[0].body, batchOf('s1'));
    assert.deepEqual(queued(paths), []);
    assert.equal(result.sent, 2);
  }));

test('a 400 drops the batch, logs the reason and continues', () =>
  withApi((r) => (r.body.sessionId === 's1' ? { status: 400, json: { message: 'no price for model x' } } : { status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('s1'), batchOf('s2')]);
    await flushQueue(paths);
    assert.deepEqual(api.sessions(), ['s1', 's2']);
    assert.deepEqual(queued(paths), []);
    assert.match(logText(paths), /dropped.*s1.*400.*no price for model x/);
  }));

test('the log names the failing field of a validation problem response', () =>
  withApi(() => ({ status: 400, json: { title: 'x', errors: { 'Rows[0].Project': ['Project is required'] } } }), async (api) => {
    const paths = setUp(api, [batchOf('s1')]);
    await flushQueue(paths);
    assert.match(logText(paths), /Rows\[0\]\.Project: Project is required/);
  }));

for (const status of [302, 403, 404, 408, 429, 500, 503]) {
  test(`a ${status} keeps that batch queued and the next one is still sent`, () =>
    withApi((r) => (r.body?.sessionId === 's1' ? { status, headers: { location: '/elsewhere' } } : { status: 200 }), async (api) => {
      const paths = setUp(api, [batchOf('s1'), batchOf('s2')]);
      await flushQueue(paths);
      assert.deepEqual(api.sessions(), ['s1', 's2']);
      assert.deepEqual(queued(paths), ['s1']);
    }));
}

test('a 401 stops the flush, keeps everything and tells the user to log in', () =>
  withApi(() => ({ status: 401 }), async (api) => {
    const paths = setUp(api, [batchOf('s1'), batchOf('s2')]);
    const result = await flushQueue(paths);
    assert.equal(api.seen.length, 1);
    assert.deepEqual(queued(paths), ['s1', 's2']);
    assert.equal(result.stopped, 'login');
    assert.match(logText(paths), /login\.js/);
    assert.match(readFileSync(paths.notice, 'utf8'), /login\.js/);
  }));

test('a network error stops the flush and keeps everything', async () => {
  const api = await fakeApi(() => ({ status: 200 }));
  api.close();
  const paths = setUp(api, [batchOf('s1'), batchOf('s2')]);
  const result = await flushQueue(paths);
  assert.equal(result.stopped, 'network');
  assert.deepEqual(queued(paths), ['s1', 's2']);
});

test('with no stored token nothing is sent and the user is told to log in', () =>
  withApi(() => ({ status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('s1')], {});
    await flushQueue(paths);
    assert.equal(api.seen.length, 0);
    assert.deepEqual(queued(paths), ['s1']);
    assert.ok(existsSync(paths.notice));
  }));

test("another user's batch, or one with no known user, is never sent under the current login", () =>
  withApi(() => ({ status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('alices')], { userId: 'bob', accessToken: TOKEN });
    enqueue(paths, { userId: null, capturedAt: 2000, batch: batchOf('nobodys') });
    enqueue(paths, { userId: 'bob', capturedAt: 3000, batch: batchOf('bobs') });
    await flushQueue(paths);
    assert.deepEqual(api.sessions(), ['bobs']);
    assert.deepEqual(queued(paths), ['alices', 'nobodys']);
  }));

test('only the newest report of a session is sent', () =>
  withApi(() => ({ status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('s1', 10), batchOf('s1', 20)]);
    await flushQueue(paths);
    assert.deepEqual(api.seen.map((r) => r.body.rows[0].inputTokens), [20]);
    assert.deepEqual(queued(paths), []);
  }));

test('an older report that arrives after a newer one was accepted is discarded', () =>
  withApi(() => ({ status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('s1', 20)]); // captured at 1000
    await flushQueue(paths);
    enqueue(paths, { userId: 'alice', capturedAt: 500, batch: batchOf('s1', 10) });
    await flushQueue(paths);
    assert.equal(api.seen.length, 1);
    assert.deepEqual(queued(paths), []);
  }));

test('a newer report queued while the older one is in flight is sent after it', async () => {
  let paths;
  const respond = (_r, n) => {
    if (n === 1) enqueue(paths, { userId: 'alice', capturedAt: 5000, batch: batchOf('s1', 20) });
    return { status: 200 };
  };
  await withApi(respond, async (api) => {
    paths = setUp(api, [batchOf('s1', 10)]);
    await flushQueue(paths);
    assert.deepEqual(api.seen.map((r) => r.body.rows[0].inputTokens), [10, 20]);
    assert.deepEqual(queued(paths), []);
  });
});

test('two senders started together send each batch once, one request at a time', async () => {
  let active = 0;
  let peak = 0;
  const respond = async () => {
    active += 1;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 20));
    active -= 1;
    return { status: 200 };
  };
  await withApi(respond, async (api) => {
    const paths = setUp(api, [batchOf('s1'), batchOf('s2'), batchOf('s3')]);
    await Promise.all([flushQueue(paths), flushQueue(paths)]);
    assert.deepEqual(api.sessions(), ['s1', 's2', 's3']);
    assert.equal(peak, 1);
  });
});

test('a lock left behind by a dead sender does not block the queue', () =>
  withApi(() => ({ status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('s1')]);
    writeFileSync(paths.lock, JSON.stringify({ pid: process.pid, token: 'dead' }));
    const anHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    utimesSync(paths.lock, anHourAgo, anHourAgo);
    await flushQueue(paths);
    assert.deepEqual(queued(paths), []);
  }));

test('an unreadable queue file is set aside and does not block the others', () =>
  withApi(() => ({ status: 200 }), async (api) => {
    const paths = setUp(api, [batchOf('s1')]);
    writeFileSync(join(paths.queue, '0000.000000000000001.json'), '{"trunc');
    await flushQueue(paths);
    assert.deepEqual(api.sessions(), ['s1']);
    assert.deepEqual(queued(paths), []);
  }));

test('the token never reaches the queue, the log or the notice, even when the server echoes it', () =>
  withApi((_r, n) => ({ status: n === 1 ? 400 : 503, json: { message: `rejected\n${TOKEN}` } }), async (api) => {
    const paths = setUp(api, [batchOf('s1'), batchOf('s2')]);
    await flushQueue(paths);
    assert.match(logText(paths), /\[redacted\]/);
    assert.equal(storedText(paths.home).includes(TOKEN), false);
    assert.equal(logText(paths).trim().split('\n').length, 2, 'one line per event');
  }));
