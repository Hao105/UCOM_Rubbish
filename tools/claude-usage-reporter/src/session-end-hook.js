// Claude Code SessionEnd hook entry point. See README.md for the settings.json entry.
//
// Confirmed against https://code.claude.com/docs/en/hooks (December 2026):
// - SessionEnd hooks share a 1.5-second budget by default, so this process only queues the batch and starts
//   send-queue.js in the background.
// - The hook may have no terminal, so it never prompts.
// - SessionEnd discards JSON output such as systemMessage. Exit code 2 shows stderr to the user and cannot
//   block the session from ending, so that is how a notice is shown.
// Exit codes: 0 nothing to say, 1 the hook failed, 2 the user has to act.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { loadConfig, reporterPaths } from './config-store.js';
import { LOGIN_NOTICE, NO_API_URL } from './messages.js';
import { resolveProjectRoot } from './project-root.js';
import { runSessionEnd } from './session-end.js';
import { readSessionTranscripts } from './session-transcripts.js';

try {
  const paths = reporterPaths();
  const config = loadConfig(paths.config);
  runSessionEnd(readFileSync(0, 'utf8'), {
    paths,
    config,
    now: Date.now,
    readTranscripts: readSessionTranscripts,
    resolveRoot: resolveProjectRoot,
    startSender,
  });
  if (!config.apiBaseUrl) finish(2, NO_API_URL);
  else if (!config.accessToken || existsSync(paths.notice)) finish(2, LOGIN_NOTICE);
} catch (err) {
  finish(1, err.message.split('\n')[0]);
}

function finish(exitCode, message) {
  process.stderr.write(`claude-usage-reporter: ${message}\n`);
  process.exitCode = exitCode;
}

// Detached and without inherited stdio: it outlives the hook, and Claude Code does not wait for its output.
// It runs in the home folder so that it does not keep the project folder in use on Windows.
function startSender() {
  const script = fileURLToPath(new URL('./send-queue.js', import.meta.url));
  const child = spawn(process.execPath, [script], { cwd: homedir(), detached: true, stdio: 'ignore', windowsHide: true });
  child.on('error', () => {}); // the batch is queued; the next session end tries again
  child.unref();
}
