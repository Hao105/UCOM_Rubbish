import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { relative, isAbsolute } from 'node:path';
import { appendLog, loadConfig, readConfig, reporterPaths, writeConfig } from '../src/config-store.js';
import { tempPaths } from '../test-support/helpers.js';

test('every reporter file lives under the user home directory, not the repository', () => {
  for (const path of Object.values(reporterPaths())) {
    const rel = relative(homedir(), path);
    assert.ok(!rel.startsWith('..') && !isAbsolute(rel), `expected ${path} under ${homedir()}`);
  }
});

test('a missing config reads as empty', () => {
  assert.deepEqual(readConfig(tempPaths().config), {});
});

test('config round-trips', () => {
  const { config } = tempPaths();
  writeConfig(config, { apiBaseUrl: 'https://cms.example', userId: 'alice', accessToken: 'tok' });
  assert.deepEqual(readConfig(config), { apiBaseUrl: 'https://cms.example', userId: 'alice', accessToken: 'tok' });
});

test('CMS_API_BASE_URL overrides the configured API URL', () => {
  const { config } = tempPaths();
  writeConfig(config, { apiBaseUrl: 'https://stored.example' });
  assert.equal(loadConfig(config, { CMS_API_BASE_URL: 'https://env.example' }).apiBaseUrl, 'https://env.example');
  assert.equal(loadConfig(config, {}).apiBaseUrl, 'https://stored.example');
});

test('appendLog appends one timestamped line per call', () => {
  const { log } = tempPaths();
  appendLog(log, 'first');
  appendLog(log, 'second\nline');
  const lines = readFileSync(log, 'utf8').trim().split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^\S+ first$/);
  assert.match(lines[1], /second line$/);
});
