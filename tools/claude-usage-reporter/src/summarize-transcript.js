import { TRANSCRIPT_FIELDS as F } from './transcript-format.js';
import { projectName } from './project-name.js';

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

// Pure: transcript text in, batch rows out. No I/O, no network.
export function summarizeTranscript(transcriptText, { projectRoot }) {
  const project = projectName(projectRoot);
  const totals = new Map();

  for (const raw of transcriptText.split('\n')) {
    if (raw.trim() === '') continue;
    const entry = JSON.parse(raw);
    const usage = entry[F.message]?.[F.messageUsage];
    if (!usage) continue;

    const usageDate = taipeiDate(entry[F.timestamp]);
    const model = entry[F.message][F.messageModel];
    const key = `${usageDate}\u0000${model}`;
    const row = totals.get(key) ?? {
      usageDate,
      project,
      model,
      inputTokens: 0,
      cacheWriteTokens: 0,
      cacheReadTokens: 0,
      outputTokens: 0,
    };
    row.inputTokens += usage[F.inputTokens] ?? 0;
    row.cacheWriteTokens += usage[F.cacheWriteTokens] ?? 0;
    row.cacheReadTokens += usage[F.cacheReadTokens] ?? 0;
    row.outputTokens += usage[F.outputTokens] ?? 0;
    totals.set(key, row);
  }

  return [...totals.values()].sort(
    (a, b) => a.usageDate.localeCompare(b.usageDate) || a.model.localeCompare(b.model),
  );
}

function taipeiDate(isoUtc) {
  return new Date(Date.parse(isoUtc) + TAIPEI_OFFSET_MS).toISOString().slice(0, 10);
}
