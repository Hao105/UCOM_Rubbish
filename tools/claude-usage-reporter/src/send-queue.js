// Background sender, started by session-end-hook.js. It has no terminal, so everything it has to say goes to the log.
import { appendLog, reporterPaths } from './config-store.js';
import { flushQueue } from './flush-queue.js';

const paths = reporterPaths();
try {
  await flushQueue(paths);
} catch (err) {
  appendLog(paths.log, `sender failed: ${err.code ?? err.name}`);
  process.exitCode = 1;
}
