// Transcript field names used by the reporter.
//
// OPEN ITEM: every value below is a working assumption about the Claude Code
// transcript (JSONL) format. They have NOT been verified. Before release, check
// each name against the current Claude Code documentation and against a real
// transcript from the same Claude Code version, and update this file only.
// Spec: spec/usage/TokenUsage.md, "Further Notes".
export const TRANSCRIPT_FIELDS = Object.freeze({
  timestamp: 'timestamp', // top-level, ISO 8601 UTC string
  message: 'message', // top-level object holding the model and usage
  messageModel: 'model', // message.model
  messageUsage: 'usage', // message.usage
  inputTokens: 'input_tokens', // message.usage.input_tokens
  cacheWriteTokens: 'cache_creation_input_tokens', // message.usage.*
  cacheReadTokens: 'cache_read_input_tokens', // message.usage.*
  outputTokens: 'output_tokens', // message.usage.output_tokens
});
