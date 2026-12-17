import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectName } from '../src/project-name.js';

test('project name is the last folder of a Windows path', () => {
  assert.equal(projectName('C:\\Users\\dev\\my-app'), 'my-app');
});

test('project name ignores a trailing separator', () => {
  assert.equal(projectName('/home/dev/my-app/'), 'my-app');
});
