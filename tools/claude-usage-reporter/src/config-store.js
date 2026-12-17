import { appendFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

// User-level config, outside any repository. Holds the API base URL, the
// developer's user id and the login token. Never a password.
export function defaultConfigPath() {
  return join(homedir(), '.cms-claude-usage', 'config.json');
}

export function readConfig(path = defaultConfigPath()) {
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function writeConfig(path, config) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(config, null, 2), { encoding: 'utf8', mode: 0o600 });
}

// Failed batches waiting for the next SessionEnd. Holds batches only (session id and rows),
// never the login token or a password.
export function defaultQueuePath() {
  return join(homedir(), '.cms-claude-usage', 'queue.json');
}

// Diagnostic log for dropped batches. User-level, never inside a repository.
export function defaultLogPath() {
  return join(homedir(), '.cms-claude-usage', 'reporter.log');
}

export function readQueue(path = defaultQueuePath()) {
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function writeQueue(path, batches) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(batches, null, 2), { encoding: 'utf8', mode: 0o600 });
}

export function appendLog(path, message) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${new Date().toISOString()} ${message}\n`, { encoding: 'utf8', mode: 0o600 });
}
