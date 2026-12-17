import { USAGE_FIELDS as F } from './transcript-format.js';

// The billed token counts of one message, from its transcript usage object.
//
// Claude Code 2.1.347 wrote some messages with all four counters reset to zero, while `iterations` (one entry per
// model call) and the message's earlier lines kept the real figures. A message that used nothing has no iterations
// to add up, so falling back to them only ever recovers reset counters. Entries of another type are not this
// model's usage and are left out.
export function billedTokens(usage) {
  const flat = readCounts(usage);
  const iterations = usage[F.iterations];
  if (!Array.isArray(iterations) || !COUNTERS.every((field) => !usage[field])) return flat;
  return iterations
    .filter((iteration) => iteration?.[F.iterationType] === F.messageIteration)
    .map(readCounts)
    .reduce(addTokens, noTokens());
}

export const noTokens = () => ({
  inputTokens: 0,
  cacheWrite5mTokens: 0,
  cacheWrite1hTokens: 0,
  cacheReadTokens: 0,
  outputTokens: 0,
});

export const addTokens = (a, b) => ({
  inputTokens: a.inputTokens + b.inputTokens,
  cacheWrite5mTokens: a.cacheWrite5mTokens + b.cacheWrite5mTokens,
  cacheWrite1hTokens: a.cacheWrite1hTokens + b.cacheWrite1hTokens,
  cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
  outputTokens: a.outputTokens + b.outputTokens,
});

const COUNTERS = [F.inputTokens, F.cacheWriteTokens, F.cacheReadTokens, F.outputTokens];

function readCounts(usage) {
  const split = usage[F.cacheWriteSplit];
  return {
    inputTokens: usage[F.inputTokens] ?? 0,
    // Without the split, cache writes are 5-minute ones, the API's default.
    cacheWrite5mTokens: (split ? split[F.cacheWrite5mTokens] : usage[F.cacheWriteTokens]) ?? 0,
    cacheWrite1hTokens: split?.[F.cacheWrite1hTokens] ?? 0,
    cacheReadTokens: usage[F.cacheReadTokens] ?? 0,
    outputTokens: usage[F.outputTokens] ?? 0,
  };
}
