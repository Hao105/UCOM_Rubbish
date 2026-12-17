import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { summarizeTranscripts } from '../src/summarize-transcript.js';
import { readSessionTranscripts } from '../src/session-transcripts.js';

const options = { projectRoot: 'C:/work/demo' };
let nextId = 0;
const usage = (input, output = 0) => ({ input_tokens: input, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: output });
const message = (timestamp, model, tokens, id = `msg_${(nextId += 1)}`) =>
  JSON.stringify({ type: 'assistant', timestamp, message: { id, model, usage: tokens } });
const summarize = (...lines) => summarizeTranscripts([lines.join('\n')], options);

test('one assistant message with usage becomes one batch row', () => {
  const tokens = { input_tokens: 100, cache_creation_input_tokens: 200, cache_read_input_tokens: 300, output_tokens: 40 };
  assert.deepEqual(summarize(message('2026-03-01T02:00:00.000Z', 'model-a', tokens)), [
    { usageDate: '2026-03-01', project: 'demo', model: 'model-a', longPrompt: false, inputTokens: 100, cacheWrite5mTokens: 200, cacheWrite1hTokens: 0, cacheReadTokens: 300, outputTokens: 40 },
  ]);
});

test('cache writes are split into 5-minute and 1-hour writes', () => {
  const tokens = {
    ...usage(1),
    cache_creation_input_tokens: 70,
    cache_creation: { ephemeral_5m_input_tokens: 20, ephemeral_1h_input_tokens: 50 },
  };
  const [row] = summarize(message('2026-03-01T02:00:00.000Z', 'model-a', tokens));
  assert.deepEqual([row.cacheWrite5mTokens, row.cacheWrite1hTokens], [20, 50]);
});

test('a last line whose counters were reset to zero is counted from its iterations', () => {
  const cacheCreation = { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 500 };
  const counts = { input_tokens: 2, cache_creation_input_tokens: 500, cache_read_input_tokens: 3000, output_tokens: 40, cache_creation: cacheCreation };
  const reset = { ...usage(0), cache_creation: cacheCreation, iterations: [{ type: 'message', ...counts }, { type: 'other', ...counts }] };
  const [row] = summarize(
    message('2026-03-01T02:00:00.000Z', 'model-a', counts, 'msg_reset'),
    message('2026-03-01T02:00:01.000Z', 'model-a', reset, 'msg_reset'),
  );
  assert.deepEqual(
    [row.inputTokens, row.cacheWrite5mTokens, row.cacheWrite1hTokens, row.cacheReadTokens, row.outputTokens],
    [2, 0, 500, 3000, 40],
  );
});

test('a message is long-prompt when input, cache reads and cache writes together exceed 100,000 tokens', () => {
  const prompt = (input) => ({
    input_tokens: input,
    cache_creation_input_tokens: 50_000,
    cache_creation: { ephemeral_5m_input_tokens: 20_000, ephemeral_1h_input_tokens: 30_000 },
    cache_read_input_tokens: 40_000,
    output_tokens: 7,
  });
  const at = '2026-03-01T02:00:00.000Z';
  const rows = summarize(
    message(at, 'model-a', prompt(10_001)), // 100,001
    message(at, 'model-a', prompt(10_000)), // 100,000: not over
    message(at, 'model-a', prompt(10_000)),
  );
  assert.deepEqual(rows.map((r) => [r.longPrompt, r.inputTokens, r.outputTokens]), [[false, 20_000, 14], [true, 10_001, 7]]);
});

test('messages on either side of Taipei midnight land on different dates', () => {
  // Taipei midnight is 16:00 UTC. 15:59 UTC is still 23:59 on the 1st in Taipei.
  const rows = summarize(
    message('2026-03-01T15:59:59.000Z', 'model-a', usage(1)),
    message('2026-03-01T16:00:00.000Z', 'model-a', usage(1)),
  );
  assert.deepEqual(rows.map((r) => [r.usageDate, r.inputTokens]), [['2026-03-01', 1], ['2026-03-02', 1]]);
});

test('a message repeated on several lines is counted once, with the usage of its last line', () => {
  const rows = summarize(
    message('2026-03-01T02:00:00.000Z', 'model-a', usage(10, 1), 'msg_x'),
    message('2026-03-01T02:00:01.000Z', 'model-a', usage(10, 1), 'msg_x'),
    message('2026-03-01T02:00:02.000Z', 'model-a', usage(10, 25), 'msg_x'),
  );
  assert.deepEqual(rows.map((r) => [r.inputTokens, r.outputTokens]), [[10, 25]]);
});

test('a message that appears in two files of the session is counted once', () => {
  const line = message('2026-03-01T02:00:00.000Z', 'model-a', usage(10), 'msg_shared');
  assert.equal(summarizeTranscripts([line, line], options)[0].inputTokens, 10);
});

test('synthetic messages are skipped', () => {
  assert.deepEqual(summarize(message('2026-03-01T02:00:00.000Z', '<synthetic>', usage(0))), []);
});

test('malformed, truncated or incomplete lines are skipped and the rest still counts', () => {
  const good = message('2026-03-01T02:00:00.000Z', 'model-a', usage(10));
  const rows = summarize(
    'not json, but mentions "usage"',
    '["usage"]',
    'null',
    good,
    message('not a date', 'model-a', usage(99)),
    good.slice(0, -20),
  );
  assert.deepEqual(rows.map((r) => r.inputTokens), [10]);
});

test('a transcript with no usage returns an empty result', () => {
  const prompt = JSON.stringify({ type: 'user', timestamp: '2026-03-01T01:00:00.000Z', message: { role: 'user', content: 'hi' } });
  assert.deepEqual(summarize(prompt), []);
});

test('fixture session: subagent files are included, repeated lines are not', () => {
  const main = fileURLToPath(new URL('./fixtures/sample-session.jsonl', import.meta.url));
  assert.deepEqual(summarizeTranscripts(readSessionTranscripts(main), options), [
    { usageDate: '2026-03-01', project: 'demo', model: 'model-a', longPrompt: false, inputTokens: 110, cacheWrite5mTokens: 200, cacheWrite1hTokens: 0, cacheReadTokens: 300, outputTokens: 45 },
    { usageDate: '2026-03-02', project: 'demo', model: 'model-a', longPrompt: false, inputTokens: 1, cacheWrite5mTokens: 1, cacheWrite1hTokens: 0, cacheReadTokens: 1, outputTokens: 1 },
    { usageDate: '2026-03-02', project: 'demo', model: 'model-b', longPrompt: false, inputTokens: 27, cacheWrite5mTokens: 1, cacheWrite1hTokens: 0, cacheReadTokens: 2, outputTokens: 5 },
  ]);
});

test('a session whose transcript file was never written has no transcripts', () => {
  const missing = fileURLToPath(new URL('./fixtures/no-such-session.jsonl', import.meta.url));
  assert.deepEqual(readSessionTranscripts(missing), []);
});
