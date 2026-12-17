import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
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
