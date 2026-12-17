import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const hookScript = join(here, '..', 'src', 'session-end-hook.js');

function runHook({ apiUrl }) {
  const home = mkdtempSync(join(tmpdir(), 'home-'));
  const transcript = join(home, 'sess.jsonl');
  writeFileSync(transcript, JSON.stringify({ timestamp: '2026-12-17T20:00:00Z', message: { model: 'x' } }) + '\n');
  const hookInput = JSON.stringify({ session_id: 's1', transcript_path: transcript, cwd: home });
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.CMS_API_BASE_URL;
  if (apiUrl) env.CMS_API_BASE_URL = apiUrl;
  return spawnSync(process.execPath, [hookScript], { input: hookInput, encoding: 'utf8', env });
}

test('hook entry runs and reports when no API URL is configured', () => {
  const run = runHook({ apiUrl: undefined });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /no API URL configured/);
});

test('hook entry exits 0 and sends nothing when the transcript has no usage', () => {
  const run = runHook({ apiUrl: 'http://127.0.0.1:9' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, '');
});
