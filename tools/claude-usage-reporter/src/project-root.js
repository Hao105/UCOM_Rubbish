import { execFileSync } from 'node:child_process';

// The project root is the git repository root when the directory is inside one,
// otherwise the working directory itself. `git` is injectable for tests.
export function resolveProjectRoot(cwd, git = defaultGit) {
  try {
    const top = git(['-C', cwd, 'rev-parse', '--show-toplevel']).trim();
    if (top !== '') return top;
  } catch {
    // Not a git repository (or git is not installed): fall through.
  }
  return cwd;
}

function defaultGit(args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}
