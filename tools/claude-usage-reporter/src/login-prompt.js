import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { createReadStream, createWriteStream } from 'node:fs';

// Asks the developer for user id and password on the controlling terminal.
// The hook's own stdin carries the JSON payload, so we cannot read it there.
// The password is returned to the caller only; it is never stored or logged.
export async function promptCredentials({ input, output, defaultUserId = '' }) {
  let hidden = false;
  const muted = new Writable({
    write(chunk, _enc, cb) {
      if (!hidden) output.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input, output: muted, terminal: true });
  const lines = rl[Symbol.asyncIterator]();
  try {
    output.write(defaultUserId ? `User id [${defaultUserId}]: ` : 'User id: ');
    const idLine = (await lines.next()).value ?? '';
    const userId = idLine.trim() || defaultUserId;

    hidden = true;
    output.write('Password: ');
    const password = (await lines.next()).value ?? '';
    hidden = false;
    output.write('\n');
    return { userId, password };
  } finally {
    rl.close();
  }
}

// Opens the controlling terminal for prompts, or returns null when there is none.
export function openTerminal() {
  const path = process.platform === 'win32' ? 'CON' : '/dev/tty';
  try {
    const input = createReadStream(path);
    const output = createWriteStream(path);
    input.on('error', () => {});
    output.on('error', () => {});
    return { input, output };
  } catch {
    return null;
  }
}

