// Transcript field names used by the reporter.
//
// The Claude Code documentation gives the transcript's location but not its line format, so these names were
// checked against real transcripts (December 2026). If a Claude Code release changes them, update this file only.
export const TRANSCRIPT_FIELDS = Object.freeze({
  timestamp: 'timestamp', // top-level, ISO 8601 UTC string
  message: 'message', // top-level object holding the model and usage
  messageId: 'id', // message.id, the same on every line of one message
  messageModel: 'model', // message.model
  messageUsage: 'usage', // message.usage
  inputTokens: 'input_tokens', // message.usage.input_tokens
  cacheWriteTokens: 'cache_creation_input_tokens', // message.usage.*
  cacheReadTokens: 'cache_read_input_tokens', // message.usage.*
  outputTokens: 'output_tokens', // message.usage.output_tokens
});

// The model of messages Claude Code writes itself, without calling a model.
export const SYNTHETIC_MODEL = '<synthetic>';
