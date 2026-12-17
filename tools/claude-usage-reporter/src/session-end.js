import { parseHookInput } from './hook-input.js';
import { summarizeTranscript } from './summarize-transcript.js';
import { submitBatch, login } from './api-client.js';

// Runs the SessionEnd flow. First retries queued batches in order, then sends the new batch.
// A batch the server accepts leaves the queue. A network error or 5xx keeps the batch queued
// (and everything behind it waits, so order is preserved). A 400 or other non-401 4xx drops
// the batch and logs the reason. On 401 it asks for credentials once per run, stores the new
// token and resends. Every I/O dependency is injected. Returns { sent, queued, error? }.
// Never throws for expected failures.
export async function runSessionEnd(rawHookInput, deps) {
  const { sessionId, transcriptPath, cwd } = parseHookInput(rawHookInput);
  const projectRoot = deps.resolveRoot(cwd);
  const rows = summarizeTranscript(deps.readTranscript(transcriptPath), { projectRoot });
  const newBatch = rows.length === 0 ? null : { sessionId, rows };

  const ctx = { config: deps.loadConfig(), deps, loginTried: false, tokens: [] };
  ctx.tokens.push(ctx.config.accessToken);

  // Flush the queue in order. Stop at the first batch that cannot be delivered yet.
  const pending = deps.loadQueue();
  let i = 0;
  let blocked = null;
  for (; i < pending.length; i++) {
    const out = await deliver(pending[i], ctx);
    if (out.outcome === 'accepted') continue;
    if (out.outcome === 'rejected') {
      log(ctx, `dropped batch ${pending[i].sessionId}: server rejected it with status ${out.status}: ${out.message}`);
      continue;
    }
    blocked = out;
    break;
  }
  let queue = pending.slice(i);
  let changed = queue.length !== pending.length;
  let error = blocked?.outcome === 'auth' ? blocked.error : undefined;
  let sent = false;

  if (newBatch) {
    if (blocked) {
      queue.push(newBatch);
      changed = true;
    } else {
      const out = await deliver(newBatch, ctx);
      if (out.outcome === 'accepted') {
        sent = true;
      } else if (out.outcome === 'rejected') {
        log(ctx, `dropped batch ${sessionId}: server rejected it with status ${out.status}: ${out.message}`);
        error = `submission failed with status ${out.status}`;
      } else {
        queue.push(newBatch);
        changed = true;
        if (out.outcome === 'auth') error = out.error;
        else log(ctx, `queued batch ${sessionId} for the next SessionEnd: ${out.reason}`);
      }
    }
  }

  if (changed) deps.saveQueue(queue);
  return { sent, queued: queue.length, ...(error ? { error } : {}) };
}

// Outcome: 'accepted' (2xx), 'rejected' (400 or other 4xx except 401), 'retry' (network error
// or 5xx), 'auth' (401 that the re-login did not fix).
async function deliver(batch, ctx) {
  let res;
  try {
    res = await submit(batch, ctx);
  } catch (err) {
    return { outcome: 'retry', reason: `network error (${err.cause?.code ?? err.message})` };
  }
  if (res.status >= 200 && res.status < 300) return { outcome: 'accepted' };
  if (res.status === 401) return { outcome: 'auth', error: res.loginError ?? 'submission failed with status 401' };
  if (res.status >= 500) return { outcome: 'retry', reason: `server responded with status ${res.status}` };
  const message = typeof res.body === 'object' && res.body !== null ? String(res.body.message ?? '') : String(res.body ?? '');
  return { outcome: 'rejected', status: res.status, message };
}

async function submit(batch, ctx) {
  const res = await post(batch, ctx);
  if (res.status !== 401 || ctx.loginTried) return res;
  ctx.loginTried = true;
  const credentials = await ctx.deps.promptCredentials(ctx.config.userId);
  if (!credentials) return { status: 401, loginError: 'login expired: log in again to send this session' };
  let token;
  try {
    token = await login({ apiBaseUrl: ctx.config.apiBaseUrl, userId: credentials.userId, password: credentials.password });
  } catch {
    return { status: 401, loginError: 'login failed: check the user id and password, then try again' };
  }
  ctx.config = { ...ctx.config, userId: token.userId, accessToken: token.accessToken };
  ctx.tokens.push(token.accessToken);
  ctx.deps.saveConfig(ctx.config);
  return post(batch, ctx);
}

function post(batch, ctx) {
  return submitBatch({ apiBaseUrl: ctx.config.apiBaseUrl, accessToken: ctx.config.accessToken, batch });
}

// Writes a log line with every token this run has held redacted.
function log(ctx, message) {
  let line = message;
  for (const token of ctx.tokens) {
    if (token) line = line.split(token).join('[redacted]');
  }
  ctx.deps.appendLog(line);
}
