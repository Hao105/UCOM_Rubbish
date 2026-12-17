// Prints the batch the SessionEnd hook would queue for one transcript. Nothing is queued or sent, and no
// config or login is needed. Use it to check the numbers against a transcript, or to inspect a fixture.
//
// Usage: node src/dry-run.js <transcript.jsonl> [cwd]
//   cwd decides the project name the same way the hook does (the git root, or the folder itself).
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { resolveProjectRoot } from './project-root.js';
import { readSessionTranscripts } from './session-transcripts.js';
import { summarizeTranscripts } from './summarize-transcript.js';

// Pure apart from reading the transcript files. Returns the same { sessionId, rows } the hook would queue.
export function dryRunBatch(transcriptPath, cwd = process.cwd()) {
  const rows = summarizeTranscripts(readSessionTranscripts(transcriptPath), { projectRoot: resolveProjectRoot(cwd) });
  return { sessionId: basename(transcriptPath).replace(/\.jsonl$/, ''), rows };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [transcriptPath, cwd] = process.argv.slice(2);
  if (!transcriptPath) {
    process.stderr.write('usage: node src/dry-run.js <transcript.jsonl> [cwd]\n');
    process.exitCode = 1;
  } else {
    process.stdout.write(`${JSON.stringify(dryRunBatch(transcriptPath, cwd), null, 2)}\n`);
  }
}
