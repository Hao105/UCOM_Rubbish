import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join, relative, isAbsolute } from 'node:path';
import { defaultConfigPath, readConfig, writeConfig } from '../src/config-store.js';

test('the default config file lives under the user home directory, not the repository', () => {
  const path = defaultConfigPath();
  const rel = relative(homedir(), path);
  assert.ok(!rel.startsWith('..') && !isAbsolute(rel), `expected ${path} under ${homedir()}`);
});

test('a missing config reads as empty', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cfg-'));
  assert.deepEqual(readConfig(join(dir, 'none.json')), {});
});

test('config round-trips and holds only the API URL, user id and token', () => {
  const dir = mkdtempSync(join(tmpdir(), 'cfg-'));
  const path = join(dir, 'nested', 'config.json');
  writeConfig(path, { apiBaseUrl: 'https://cms.example', userId: 'alice', accessToken: 'tok' });
  assert.deepEqual(readConfig(path), { apiBaseUrl: 'https://cms.example', userId: 'alice', accessToken: 'tok' });
  assert.doesNotMatch(readFileSync(path, 'utf8'), /password/i);
});
