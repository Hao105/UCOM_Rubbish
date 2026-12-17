// Transcript field names used by the reporter.
//
// The Claude Code documentation gives the transcript's location but not its line format, so these names were
// checked against real transcripts (December 2026). If a Claude Code release changes them, update this file only.
export const TRANSCRIPT_FIELDS = Object.freeze({
  timestamp: 'timestamp', // top-level, ISO 8601 UTC string
  message: 'message', // top-level object holding the model and usage
  messageId: 'id', // message.id, the same on every line of one message
  messageModel: 'model', // message.model
  messageUsage: 'usage', // message.usage, see USAGE_FIELDS
});

// Inside message.usage. Each entry of `iterations` repeats the counters and the cache write split.
export const USAGE_FIELDS = Object.freeze({
  inputTokens: 'input_tokens',
  cacheWriteTokens: 'cache_creation_input_tokens', // both durations together
  cacheWriteSplit: 'cache_creation', // object with the two fields below
  cacheWrite5mTokens: 'ephemeral_5m_input_tokens',
  cacheWrite1hTokens: 'ephemeral_1h_input_tokens',
  cacheReadTokens: 'cache_read_input_tokens',
  outputTokens: 'output_tokens',
  iterations: 'iterations', // array, one entry per model call
  iterationType: 'type',
  messageIteration: 'message', // the iterationType of a call to the message's own model
});

// The model of messages Claude Code writes itself, without calling a model.
export const SYNTHETIC_MODEL = '<synthetic>';
