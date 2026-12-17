import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reporterPaths, writeConfig } from '../src/config-store.js';
import { pendingEntries } from '../src/queue-store.js';
import { fakeApi } from '../test-support/helpers.js';

const hookScript = fileURLToPath(new URL('../src/session-end-hook.js', import.meta.url));
const usageLine = JSON.stringify({
  timestamp: '2026-12-17T20:00:00Z',
  message: { id: 'm1', model: 'model-a', usage: { input_tokens: 1, output_tokens: 1 } },
});

// Runs the real hook process with a temporary home directory.
async function runHook({ config, rawInput }) {
  const home = mkdtempSync(join(tmpdir(), 'home-'));
  const paths = reporterPaths(join(home, '.cms-claude-usage'));
  if (config) writeConfig(paths.config, config);
  const transcriptPath = join(home, 'sess.jsonl');
  writeFileSync(transcriptPath, `${usageLine}\n`);
  const env = { ...process.env, HOME: home, USERPROFILE: home };
  delete env.CMS_API_BASE_URL;
  const child = spawn(process.execPath, [hookScript], { env });
  let stderr = '';
  child.stderr.on('data', (c) => (stderr += c));
  child.stdin.end(rawInput ?? JSON.stringify({ session_id: 's1', transcript_path: transcriptPath, cwd: home }));
  const status = await new Promise((resolve) => child.on('close', resolve));
  return { status, stderr, paths };
}

async function eventually(check) {
  for (let i = 0; i < 100 && !check(); i += 1) await new Promise((r) => setTimeout(r, 50));
  assert.ok(check());
}

test('the hook exits while the server is still answering, and the background sender delivers the batch', async () => {
  let release;
  const held = new Promise((r) => (release = r));
  const api = await fakeApi(async () => {
    await held;
    return { status: 200 };
  });
  try {
    const run = await runHook({ config: { apiBaseUrl: api.baseUrl, userId: 'alice', accessToken: 'tok' } });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stderr, '');
    assert.equal(pendingEntries(run.paths).length, 1);
    await eventually(() => api.seen.length === 1);
    release();
    await eventually(() => pendingEntries(run.paths).length === 0);
  } finally {
    release();
    api.close();
  }
});

// Exit code 2 is what makes Claude Code show a SessionEnd hook's stderr to the user. It cannot block the exit.
test('before any login the batch is kept and the user is told to run the login command', async () => {
  const run = await runHook({ config: { apiBaseUrl: 'http://127.0.0.1:9' } });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /login\.js/);
  assert.equal(pendingEntries(run.paths).length, 1);
});

test('with no API URL the batch is kept and the user is told to configure it', async () => {
  const run = await runHook({});
  assert.equal(run.status, 2);
  assert.match(run.stderr, /API URL/);
  assert.equal(pendingEntries(run.paths).length, 1);
});

test('unusable hook input is reported on one line, without a stack trace', async () => {
  const run = await runHook({ rawInput: 'nonsense' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /^claude-usage-reporter: .*\n$/);
});
