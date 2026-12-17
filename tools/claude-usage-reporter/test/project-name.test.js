import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectName } from '../src/project-name.js';

test('project name is the last folder of a Windows path', () => {
  assert.equal(projectName('C:\\Users\\dev\\my-app'), 'my-app');
});

test('project name ignores a trailing separator', () => {
  assert.equal(projectName('/home/dev/my-app/'), 'my-app');
});

test('a path with no folder name still gives a project name the server accepts', () => {
  assert.equal(projectName('/'), 'unknown');
});

test('a very long folder name is cut to the 200 characters the server accepts', () => {
  assert.equal(projectName(`/home/${'x'.repeat(250)}`).length, 200);
});
