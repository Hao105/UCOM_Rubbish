import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The text of every transcript file of a session: the main file, then the subagents' files.
// Claude Code writes subagent messages to `<main file without .jsonl>/subagents/`, in nested folders for
// some kinds of run, and not to the main file. A session that never wrote a transcript has no files.
export function readSessionTranscripts(mainPath) {
  const subagentDir = join(mainPath.replace(/\.jsonl$/, ''), 'subagents');
  return [mainPath, ...jsonlFiles(subagentDir)].map(readIfExists).filter((text) => text !== null);
}

function jsonlFiles(dir) {
  return (ifExists(() => readdirSync(dir, { recursive: true })) ?? [])
    .filter((name) => name.endsWith('.jsonl'))
    .sort()
    .map((name) => join(dir, name));
}

const readIfExists = (path) => ifExists(() => readFileSync(path, 'utf8'));

function ifExists(read) {
  try {
    return read();
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}
