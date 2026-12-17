import { randomUUID } from 'node:crypto';
import { linkSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

// Far longer than one request may take (api-client.js), and the holder refreshes the lock before each request.
const STALE_MS = 5 * 60 * 1000;

// Lets one sender run at a time, so reports reach the server in the order the sender chose.
// Returns { refresh, release }, or null when another sender is running.
export function acquireSenderLock(path) {
  mkdirSync(dirname(path), { recursive: true });
  const token = randomUUID();
  if (!tryCreate(path, token) && !(removeIfStale(path) && tryCreate(path, token))) return null;
  const held = () => read(path)?.token === token;
  return {
    // False when the lock was taken over: the caller must stop sending.
    refresh() {
      if (!held()) return false;
      const now = new Date();
      utimesSync(path, now, now);
      return true;
    },
    release() {
      if (held()) rmSync(path, { force: true });
    },
  };
}

function tryCreate(path, token) {
  try {
    writeFileSync(path, JSON.stringify({ pid: process.pid, token }), { flag: 'wx', mode: 0o600 });
    return true;
  } catch (err) {
    // Windows reports a file that is being deleted as EPERM.
    if (err.code === 'EEXIST' || err.code === 'EPERM') return false;
    throw err;
  }
}

function removeIfStale(path) {
  const seen = read(path);
  if (seen === null) return true; // released in the meantime
  if (Date.now() - seen.mtimeMs <= STALE_MS && isRunning(seen.pid)) return false;

  // Two senders can both see the stale lock. Move it aside first: if what was moved is not the stale
  // lock, the other sender has already replaced it, so put that one back and give up.
  const aside = `${path}.${randomUUID()}`;
  try {
    renameSync(path, aside);
  } catch {
    return false;
  }
  const moved = read(aside);
  const wasStale = moved?.token === seen.token;
  if (!wasStale) {
    try {
      linkSync(aside, path);
    } catch {
      // A third sender holds the lock now; the moved one's owner notices at its next refresh.
    }
  }
  rmSync(aside, { force: true });
  return wasStale;
}

// { pid, token, mtimeMs }, or null when there is no lock. pid and token are undefined while it is being written.
function read(path) {
  try {
    const { mtimeMs } = statSync(path);
    const text = readFileSync(path, 'utf8');
    return { ...(text === '' ? {} : JSON.parse(text)), mtimeMs };
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    return { mtimeMs: Date.now() };
  }
}

function isRunning(pid) {
  if (pid === undefined) return true; // unknown: rely on the age
  try {
    process.kill(pid, 0); // signal 0 only checks that the process exists
    return true;
  } catch (err) {
    return err.code !== 'ESRCH';
  }
}
