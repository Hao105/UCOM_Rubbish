import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveProjectRoot } from '../src/project-root.js';

test('project root is the git repository root when git reports one', () => {
  const git = (args) => {
    assert.deepEqual(args, ['-C', 'C:\\work\\my-app\\src', 'rev-parse', '--show-toplevel']);
    return 'C:/work/my-app\n';
  };
  assert.equal(resolveProjectRoot('C:\\work\\my-app\\src', git), 'C:/work/my-app');
});

test('project root falls back to the working directory outside a git repository', () => {
  const git = () => {
    throw new Error('not a git repository');
  };
  assert.equal(resolveProjectRoot('/home/dev/scratch', git), '/home/dev/scratch');
});
