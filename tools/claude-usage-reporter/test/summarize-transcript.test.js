import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { summarizeTranscript } from '../src/summarize-transcript.js';

const fixture = (name) =>
  readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)), 'utf8');
const line = (obj) => JSON.stringify(obj);
const assistant = (timestamp, model, usage, extra = {}) => ({
  type: 'assistant',
  timestamp,
  ...extra,
  message: { model, usage },
});

test('one assistant message with usage becomes one batch row', () => {
  const transcript = line(
    assistant('2026-03-01T02:00:00.000Z', 'model-a', {
      input_tokens: 100,
      cache_creation_input_tokens: 200,
      cache_read_input_tokens: 300,
      output_tokens: 40,
    }),
  );

  const rows = summarizeTranscript(transcript, { projectRoot: 'C:/work/demo' });

  assert.deepEqual(rows, [
    {
      usageDate: '2026-03-01',
      project: 'demo',
      model: 'model-a',
      inputTokens: 100,
      cacheWriteTokens: 200,
      cacheReadTokens: 300,
      outputTokens: 40,
    },
  ]);
});

test('messages on either side of Taipei midnight land on different dates', () => {
  // Taipei midnight is 16:00 UTC. 15:59 UTC is still 23:59 on the 1st in Taipei.
  const usage = { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 1 };
  const transcript = [
    assistant('2026-03-01T15:59:59.000Z', 'model-a', usage),
    assistant('2026-03-01T16:00:00.000Z', 'model-a', usage),
  ].map(line).join('\n');

  const rows = summarizeTranscript(transcript, { projectRoot: 'C:/work/demo' });

  assert.deepEqual(
    rows.map((r) => [r.usageDate, r.inputTokens]),
    [
      ['2026-03-01', 1],
      ['2026-03-02', 1],
    ],
  );
});

test('subagent (sidechain) usage is included in the totals', () => {
  const usage = { input_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0 };
  const transcript = [
    assistant('2026-03-01T02:00:00.000Z', 'model-a', usage),
    assistant('2026-03-01T02:05:00.000Z', 'model-a', usage, { isSidechain: true }),
  ].map(line).join('\n');

  const rows = summarizeTranscript(transcript, { projectRoot: 'C:/work/demo' });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].inputTokens, 10);
});

test('a transcript with no usage returns an empty result', () => {
  const transcript = [
    line({ type: 'user', timestamp: '2026-03-01T01:00:00.000Z', message: { role: 'user', content: 'hi' } }),
  ].join('\n');

  assert.deepEqual(summarizeTranscript(transcript, { projectRoot: 'C:/work/demo' }), []);
});

test('fixture session: rows split by Taipei date and model, subagent included, cache counted separately', () => {
  const rows = summarizeTranscript(fixture('sample-session.jsonl'), { projectRoot: 'C:/work/demo' });

  assert.deepEqual(rows, [
    {
      usageDate: '2026-03-01',
      project: 'demo',
      model: 'model-a',
      inputTokens: 110,
      cacheWriteTokens: 200,
      cacheReadTokens: 300,
      outputTokens: 45,
    },
    {
      usageDate: '2026-03-02',
      project: 'demo',
      model: 'model-a',
      inputTokens: 1,
      cacheWriteTokens: 1,
      cacheReadTokens: 1,
      outputTokens: 1,
    },
    {
      usageDate: '2026-03-02',
      project: 'demo',
      model: 'model-b',
      inputTokens: 7,
      cacheWriteTokens: 1,
      cacheReadTokens: 2,
      outputTokens: 3,
    },
  ]);
});
