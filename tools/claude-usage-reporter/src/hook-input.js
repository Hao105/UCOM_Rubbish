// Claude Code SessionEnd hook input field names, confirmed against
// https://code.claude.com/docs/en/hooks#sessionend-input (December 2026). The input also has
// `hook_event_name` and `reason`, which the reporter does not need.
export const HOOK_FIELDS = Object.freeze({
  sessionId: 'session_id', // top-level string
  transcriptPath: 'transcript_path', // top-level path to the session JSONL
  cwd: 'cwd', // top-level working directory when the hook runs
});

// Pure: hook stdin text in, the fields the reporter needs out.
export function parseHookInput(raw) {
  const input = JSON.parse(raw);
  for (const field of [HOOK_FIELDS.transcriptPath, HOOK_FIELDS.sessionId]) {
    if (!input[field]) throw new Error(`hook input has no ${field}`);
  }
  return {
    sessionId: input[HOOK_FIELDS.sessionId],
    transcriptPath: input[HOOK_FIELDS.transcriptPath],
    cwd: input[HOOK_FIELDS.cwd] ?? process.cwd(),
  };
}
