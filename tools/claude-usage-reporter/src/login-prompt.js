import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

// Asks the developer for user id and password. Only login.js uses it: the hook never prompts.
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
