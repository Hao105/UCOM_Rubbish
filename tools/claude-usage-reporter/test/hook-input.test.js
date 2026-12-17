import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHookInput } from '../src/hook-input.js';

test('reads session id, transcript path and cwd from the SessionEnd hook input', () => {
  const raw = JSON.stringify({
    session_id: 'abc-123',
    transcript_path: 'C:\\Users\\dev\\.claude\\projects\\x\\abc-123.jsonl',
    cwd: 'C:\\work\\my-app',
    hook_event_name: 'SessionEnd',
  });
  assert.deepEqual(parseHookInput(raw), {
    sessionId: 'abc-123',
    transcriptPath: 'C:\\Users\\dev\\.claude\\projects\\x\\abc-123.jsonl',
    cwd: 'C:\\work\\my-app',
  });
});

test('rejects hook input without a transcript path', () => {
  assert.throws(() => parseHookInput(JSON.stringify({ session_id: 'abc' })), /transcript_path/);
});

test('rejects hook input without a session id', () => {
  assert.throws(() => parseHookInput(JSON.stringify({ transcript_path: '/t/abc.jsonl' })), /session_id/);
});
