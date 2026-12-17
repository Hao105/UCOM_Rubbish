import { rmSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { submitBatch } from './api-client.js';
import { appendLog, loadConfig, writeFileAtomic } from './config-store.js';
import { LOGIN_NOTICE, NO_API_URL } from './messages.js';
import { isSuperseded, markAccepted, pendingEntries, pruneAccepted, removeEntry } from './queue-store.js';
import { acquireSenderLock } from './sender-lock.js';

const MAX_REASON_LENGTH = 500;

// Sends the logged-in user's queued batches, oldest first.
//   2xx            the batch leaves the queue
//   400            the batch is dropped with a log line: resending it cannot succeed
//   401, network   the flush stops and everything stays queued: the next batch would fail the same way
//   anything else  that batch stays queued and the next one is tried, so one bad batch cannot block the rest
// Only one flush runs at a time. `waitMs` is how long to wait for another one to finish.
// Returns { sent, stopped }, with stopped one of undefined, 'busy', 'config', 'login' or 'network'.
export async function flushQueue(paths, { env = process.env, waitMs = 0 } = {}) {
  const config = loadConfig(paths.config, env);
  const run = { paths, config, log: redactingLog(paths, config.accessToken), attempted: new Set(), sent: 0 };

  if (!config.apiBaseUrl) {
    run.log(NO_API_URL);
    return { sent: 0, stopped: 'config' };
  }
  if (!config.accessToken) {
    requireLogin(run);
    return { sent: 0, stopped: 'login' };
  }

  // A sender that finds the lock taken exits and relies on the holder. So after releasing it, look once
  // more for a batch that was queued while the last pass was finishing.
  let stopped;
  do {
    const lock = await waitForLock(paths, waitMs);
    if (!lock) return { sent: run.sent, stopped: 'busy' };
    try {
      stopped = await sendPending(run, lock);
      pruneAccepted(paths);
    } finally {
      lock.release();
    }
  } while (!stopped && unattempted(run).length > 0);

  const others = pendingEntries(paths).filter((entry) => entry.userId !== config.userId).length;
  if (others > 0) run.log(`${others} batch(es) stay queued: they belong to another user, or were queued before any login`);
  return { sent: run.sent, stopped };
}

const unattempted = ({ paths, config, attempted }) =>
  pendingEntries(paths).filter((entry) => entry.userId === config.userId && !attempted.has(entry.file));

async function sendPending(run, lock) {
  const { paths, config, log } = run;
  for (const entry of unattempted(run)) {
    run.attempted.add(entry.file);
    if (isSuperseded(paths, entry)) {
      removeEntry(paths, entry);
      continue;
    }
    if (!lock.refresh()) return 'busy';

    const name = `batch ${entry.batch.sessionId}`;
    let res;
    try {
      res = await submitBatch({ apiBaseUrl: config.apiBaseUrl, accessToken: config.accessToken, batch: entry.batch });
    } catch (err) {
      log(`${name} stays queued: network error (${err.cause?.code ?? err.message})`);
      return 'network';
    }

    if (res.status >= 200 && res.status < 300) {
      markAccepted(paths, entry);
      removeEntry(paths, entry);
      rmSync(paths.notice, { force: true });
      run.sent += 1;
    } else if (res.status === 400) {
      removeEntry(paths, entry);
      log(`dropped ${name}: the server rejected it with status 400: ${reason(res.body)}`);
    } else if (res.status === 401) {
      requireLogin(run);
      return 'login';
    } else {
      log(`${name} stays queued: the server answered with status ${res.status}: ${reason(res.body)}`);
    }
  }
  return undefined;
}

async function waitForLock(paths, waitMs) {
  const deadline = Date.now() + waitMs;
  for (;;) {
    const lock = acquireSenderLock(paths.lock);
    if (lock || Date.now() >= deadline) return lock;
    await sleep(100);
  }
}

// The log keeps the history; the hook shows the notice to the user at the next session end.
function requireLogin({ paths, log }) {
  log(LOGIN_NOTICE);
  writeFileAtomic(paths.notice, `${LOGIN_NOTICE}\n`);
}

// The API answers { message } for its own rules and { errors: { field: [text] } } for DTO validation.
function reason(body) {
  if (typeof body !== 'object' || body === null) return String(body ?? '');
  const fields = Object.entries(body.errors ?? {}).map(([field, texts]) => `${field}: ${[texts].flat().join(', ')}`);
  return fields.length > 0 ? fields.join('; ') : String(body.message ?? '');
}

function redactingLog(paths, token) {
  return (message) => {
    const line = token ? message.split(token).join('[redacted]') : message;
    appendLog(paths.log, line.slice(0, MAX_REASON_LENGTH));
  };
}
