import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { resolveProjectRoot } from '../src/project-root.js';

const temp = () => mkdtempSync(join(tmpdir(), 'root-'));

test('project root is the nearest folder that holds a git repository', () => {
  const repo = temp();
  mkdirSync(join(repo, '.git'));
  mkdirSync(join(repo, 'src', 'deep'), { recursive: true });
  assert.equal(resolveProjectRoot(join(repo, 'src', 'deep')), repo);
});

test('a git worktree, where .git is a file, is its own root', () => {
  const tree = temp();
  writeFileSync(join(tree, '.git'), 'gitdir: elsewhere');
  mkdirSync(join(tree, 'src'));
  assert.equal(resolveProjectRoot(join(tree, 'src')), tree);
});

test('project root falls back to the working directory outside a git repository', () => {
  const dir = temp();
  assert.equal(resolveProjectRoot(dir), dir);
});
