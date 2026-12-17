import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PassThrough, Writable } from 'node:stream';
import { promptCredentials } from '../src/login-prompt.js';

function collector() {
  const chunks = [];
  const output = new Writable({
    write(chunk, _enc, cb) {
      chunks.push(chunk.toString());
      cb();
    },
  });
  return { output, text: () => chunks.join('') };
}

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));

test('prompts for user id and password and returns them without echoing the password', async () => {
  const input = new PassThrough();
  const { output, text } = collector();
  const pending = promptCredentials({ input, output, defaultUserId: '' });
  input.write('alice\n');
  await tick();
  input.write('pw-secret-1\n');
  assert.deepEqual(await pending, { userId: 'alice', password: 'pw-secret-1' });
  assert.match(text(), /Password/);
  assert.equal(text().includes('pw-secret-1'), false);
});

test('a blank user id falls back to the last user id', async () => {
  const input = new PassThrough();
  const { output } = collector();
  const pending = promptCredentials({ input, output, defaultUserId: 'bob' });
  input.write('\n');
  await tick();
  input.write('pw\n');
  assert.deepEqual(await pending, { userId: 'bob', password: 'pw' });
});
