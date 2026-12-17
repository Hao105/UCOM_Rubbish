import { SYNTHETIC_MODEL, TRANSCRIPT_FIELDS as F } from './transcript-format.js';
import { addTokens, billedTokens, isLongPrompt, noTokens } from './message-usage.js';
import { projectName } from './project-name.js';

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;

// Pure: the texts of one session's transcript files in, batch rows out. No I/O, no network.
export function summarizeTranscripts(transcripts, { projectRoot }) {
  const project = projectName(projectRoot);
  const totals = new Map();

  for (const { usageDate, model, usage } of usageMessages(transcripts)) {
    const tokens = billedTokens(usage);
    const longPrompt = isLongPrompt(tokens);
    const key = `${usageDate}\u0000${model}\u0000${longPrompt}`;
    const row = totals.get(key) ?? { usageDate, project, model, longPrompt, ...noTokens() };
    totals.set(key, { ...row, ...addTokens(row, tokens) });
  }

  return [...totals.values()].sort(
    (a, b) => a.usageDate.localeCompare(b.usageDate) || a.model.localeCompare(b.model) || a.longPrompt - b.longPrompt,
  );
}

// One message is written as several lines (one per content block), each repeating the message's usage.
// Keeps the last line of each message id, across all files. A line without an id counts on its own.
function usageMessages(transcripts) {
  const messages = new Map();
  for (const text of transcripts) {
    for (const line of text.split('\n')) {
      const parsed = parseUsageLine(line);
      if (parsed) messages.set(parsed.id ?? Symbol('no id'), parsed);
    }
  }
  return messages.values();
}

// Null for a line that carries no billable usage or cannot be read, such as one cut off by a crash.
function parseUsageLine(line) {
  if (!line.includes(`"${F.messageUsage}"`)) return null; // most lines: not worth parsing
  let entry;
  try {
    entry = JSON.parse(line);
  } catch {
    return null;
  }
  const message = entry?.[F.message];
  const usage = message?.[F.messageUsage];
  const model = message?.[F.messageModel];
  const usageDate = taipeiDate(entry?.[F.timestamp]);
  if (!usage || !model || model === SYNTHETIC_MODEL || !usageDate) return null;
  return { id: message[F.messageId], usageDate, model, usage };
}

function taipeiDate(isoUtc) {
  const instant = Date.parse(isoUtc);
  return Number.isNaN(instant) ? null : new Date(instant + TAIPEI_OFFSET_MS).toISOString().slice(0, 10);
}
