import { parseHookInput } from './hook-input.js';
import { summarizeTranscript } from './summarize-transcript.js';
import { submitBatch, login } from './api-client.js';

// Runs the SessionEnd flow: parse the hook input, summarise the transcript, post
// the batch with the stored token. On 401 it asks for credentials once, stores
// the new token and resends this batch once. Every I/O dependency is injected.
// Returns { sent, error? }. Never throws for expected failures.
export async function runSessionEnd(rawHookInput, deps) {
  const { sessionId, transcriptPath, cwd } = parseHookInput(rawHookInput);
  const projectRoot = deps.resolveRoot(cwd);
  const rows = summarizeTranscript(deps.readTranscript(transcriptPath), { projectRoot });
  if (rows.length === 0) return { sent: false };

  const batch = { sessionId, rows };
  let config = deps.loadConfig();
  let res = await submitBatch({ apiBaseUrl: config.apiBaseUrl, accessToken: config.accessToken, batch });
  if (res.status === 401) {
    const credentials = await deps.promptCredentials(config.userId);
    if (!credentials) return { sent: false, error: 'login expired: log in again to send this session' };
    let token;
    try {
      token = await login({ apiBaseUrl: config.apiBaseUrl, userId: credentials.userId, password: credentials.password });
    } catch {
      return { sent: false, error: 'login failed: check the user id and password, then try again' };
    }
    config = { ...config, userId: token.userId, accessToken: token.accessToken };
    deps.saveConfig(config);
    res = await submitBatch({ apiBaseUrl: config.apiBaseUrl, accessToken: config.accessToken, batch });
  }
  if (res.status >= 200 && res.status < 300) return { sent: true };
  return { sent: false, error: `submission failed with status ${res.status}` };
}
