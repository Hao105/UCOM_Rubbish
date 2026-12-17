import { appendFileSync, closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

// Every file the reporter keeps. User-level, outside any repository.
export function reporterPaths(home = join(homedir(), '.cms-claude-usage')) {
  return {
    home,
    config: join(home, 'config.json'), // API URL, user id and login token; never a password
    queue: join(home, 'queue'), // one file per unsent batch
    accepted: join(home, 'accepted'), // per session: capture time of the newest accepted report
    lock: join(home, 'sender.lock'), // held by the one running sender
    log: join(home, 'reporter.log'),
    notice: join(home, 'login-required.txt'), // present while the user has to log in again
  };
}

export function readConfig(path) {
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, 'utf8'));
}

// The stored config, with the API URL taken from CMS_API_BASE_URL when that is set.
export function loadConfig(path, env = process.env) {
  const stored = readConfig(path);
  return env.CMS_API_BASE_URL ? { ...stored, apiBaseUrl: env.CMS_API_BASE_URL } : stored;
}

export function writeConfig(path, config) {
  writeFileAtomic(path, JSON.stringify(config, null, 2));
}

export function appendLog(path, message) {
  mkdirSync(dirname(path), { recursive: true });
  const line = message.replace(/\s*[\r\n]+\s*/g, ' ');
  appendFileSync(path, `${new Date().toISOString()} ${line}\n`, { encoding: 'utf8', mode: 0o600 });
}

// Flushes to disk, then renames into place: a reader sees the whole file or none of it.
export function writeFileAtomic(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  const temp = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(temp, 'wx', 0o600);
  try {
    writeFileSync(fd, text, 'utf8');
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(temp, path);
}
