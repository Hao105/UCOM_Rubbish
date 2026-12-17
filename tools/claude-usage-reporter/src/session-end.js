import { parseHookInput } from './hook-input.js';
import { enqueue, pendingEntries } from './queue-store.js';
import { summarizeTranscripts } from './summarize-transcript.js';

// The part of the report that runs inside the hook's time budget: writes the session's batch to the queue,
// then starts the background sender. No network and no prompt, so a batch is safe even when the hook is
// canceled right after the write.
export function runSessionEnd(rawHookInput, { paths, config, now, readTranscripts, resolveRoot, startSender }) {
  const { sessionId, transcriptPath, cwd } = parseHookInput(rawHookInput);
  const capturedAt = now(); // before reading, so a report that read more of the transcript is never the older one
  const rows = summarizeTranscripts(readTranscripts(transcriptPath), { projectRoot: resolveRoot(cwd) });
  if (rows.length > 0) enqueue(paths, { userId: config.userId ?? null, capturedAt, batch: { sessionId, rows } });
  if (pendingEntries(paths).length > 0) startSender();
}
