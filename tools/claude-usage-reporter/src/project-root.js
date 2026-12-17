import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

// The project root is the git repository root when the directory is inside one, otherwise the directory itself.
// Looks for `.git` (a folder, or a file in a worktree) instead of running git, to stay inside the hook's time budget.
export function resolveProjectRoot(cwd) {
  for (let dir = cwd; ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) return dir;
    if (dirname(dir) === dir) return cwd;
  }
}
