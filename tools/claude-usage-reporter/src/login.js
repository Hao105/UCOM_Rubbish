// Interactive login: node src/login.js. Stores the new token and user id, then sends what is queued.
import { rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { login } from './api-client.js';
import { loadConfig, readConfig, reporterPaths, writeConfig } from './config-store.js';
import { flushQueue } from './flush-queue.js';
import { promptCredentials } from './login-prompt.js';
import { NO_API_URL } from './messages.js';
import { claimUnownedEntries, pendingEntries } from './queue-store.js';

const LOCK_WAIT_MS = 10_000; // a background sender may be finishing with the old token

export async function runLogin({ paths, env = process.env, promptCredentials: prompt }) {
  const { apiBaseUrl, userId } = loadConfig(paths.config, env);
  if (!apiBaseUrl) return { ok: false, message: NO_API_URL };
  const credentials = await prompt(userId);
  if (!credentials) return { ok: false, message: 'login needs a terminal: run this command in one' };

  let session;
  try {
    session = await login({ apiBaseUrl, ...credentials });
  } catch (err) {
    return { ok: false, message: loginFailure(err) };
  }
  writeConfig(paths.config, { ...readConfig(paths.config), userId: session.userId, accessToken: session.accessToken });
  rmSync(paths.notice, { force: true });

  claimUnownedEntries(paths, session.userId);
  const { sent } = await flushQueue(paths, { env, waitMs: LOCK_WAIT_MS });
  const left = pendingEntries(paths).length;
  const details = left > 0 ? `${sent} batch(es) sent, ${left} still queued (see ${paths.log})` : `${sent} batch(es) sent`;
  return { ok: true, message: `logged in as ${session.userName ?? session.userId}; ${details}` };
}

function loginFailure({ status }) {
  if (status === 400 || status === 401) return 'login failed: check the user id and password';
  return status ? `login failed: the server answered with status ${status}` : 'login failed: could not reach the server';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await runLogin({
    paths: reporterPaths(),
    promptCredentials: async (defaultUserId) =>
      process.stdin.isTTY ? promptCredentials({ input: process.stdin, output: process.stdout, defaultUserId }) : null,
  });
  (result.ok ? process.stdout : process.stderr).write(`${result.message}\n`);
  process.exitCode = result.ok ? 0 : 1;
}
