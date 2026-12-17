import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { writeFileAtomic } from './config-store.js';

// Unsent batches, one file each: `<key>.<capturedAt>.json`. The key identifies the user and session, and
// capturedAt is when the transcript was read, so of two reports of one session the later one wins whatever
// order the files were written in. Sessions that end together write different files and never share one.
// An entry holds { userId, capturedAt, batch }: never the login token or a password.
// userId is null when nobody had logged in on this machine yet.

const ACCEPTED_KEPT_MS = 60 * 24 * 60 * 60 * 1000; // the server refuses usage older than 30 days

export function enqueue(paths, { userId, capturedAt, batch }) {
  const name = `${entryKey(userId, batch.sessionId)}.${String(capturedAt).padStart(15, '0')}.json`;
  writeFileAtomic(join(paths.queue, name), JSON.stringify({ userId, capturedAt, batch }));
}

// The newest entry of each user and session, oldest first. A file that cannot be parsed is renamed to
// `.corrupt` so it is kept for inspection but never read again.
export function pendingEntries(paths) {
  const newest = new Map();
  for (const file of queueFiles(paths)) newest.set(keyOf(file), file); // sorted, so the last one is the newest
  return [...newest.values()]
    .map((file) => readEntry(paths, file))
    .filter((entry) => entry !== null)
    .sort((a, b) => a.capturedAt - b.capturedAt);
}

// Removes the entry and every older report of the same session. A newer one stays.
export function removeEntry(paths, entry) {
  for (const file of queueFiles(paths)) {
    if (keyOf(file) === entry.key && file <= entry.file) rmSync(join(paths.queue, file), { force: true });
  }
}

// Remembers the accepted report, so an older one that shows up later is not sent over it.
export function markAccepted(paths, entry) {
  writeFileAtomic(join(paths.accepted, entry.key), String(entry.capturedAt));
}

export function isSuperseded(paths, entry) {
  try {
    return Number(readFileSync(join(paths.accepted, entry.key), 'utf8')) >= entry.capturedAt;
  } catch {
    return false;
  }
}

export function pruneAccepted(paths) {
  for (const name of list(paths.accepted)) {
    const path = join(paths.accepted, name);
    if (Date.now() - statSync(path).mtimeMs > ACCEPTED_KEPT_MS) rmSync(path, { force: true });
  }
}

// Gives the entries queued before any login to the user who just logged in.
export function claimUnownedEntries(paths, userId) {
  for (const entry of pendingEntries(paths)) {
    if (entry.userId !== null) continue;
    enqueue(paths, { userId, capturedAt: entry.capturedAt, batch: entry.batch });
    removeEntry(paths, entry);
  }
}

function readEntry(paths, file) {
  const path = join(paths.queue, file);
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    return null; // removed by a sender since the folder was listed
  }
  try {
    const { userId, capturedAt, batch } = JSON.parse(text);
    return { file, key: keyOf(file), userId, capturedAt, batch };
  } catch {
    renameSync(path, `${path}.corrupt`);
    return null;
  }
}

const queueFiles = (paths) => list(paths.queue).filter((name) => name.endsWith('.json')).sort();

const keyOf = (file) => file.slice(0, file.indexOf('.'));

const entryKey = (userId, sessionId) =>
  createHash('sha256').update(JSON.stringify([userId, sessionId])).digest('hex').slice(0, 32);

function list(dir) {
  mkdirSync(dir, { recursive: true });
  return readdirSync(dir);
}
