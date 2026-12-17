// Claude Code SessionEnd hook input field names.
//
// OPEN ITEM: these names are a working assumption and have NOT been verified
// against the current Claude Code documentation or a real hook payload. Before
// release, check each name against the docs and update this file only.
// Same caveat as transcript-format.js.
export const HOOK_FIELDS = Object.freeze({
  sessionId: 'session_id', // top-level string
  transcriptPath: 'transcript_path', // top-level path to the session JSONL
  cwd: 'cwd', // top-level working directory when the session ended
});

// Pure: hook stdin text in, the fields the reporter needs out.
export function parseHookInput(raw) {
  const input = JSON.parse(raw);
  const transcriptPath = input[HOOK_FIELDS.transcriptPath];
  if (!transcriptPath) throw new Error(`hook input has no ${HOOK_FIELDS.transcriptPath}`);
  return {
    sessionId: input[HOOK_FIELDS.sessionId] ?? '',
    transcriptPath,
    cwd: input[HOOK_FIELDS.cwd] ?? process.cwd(),
  };
}
