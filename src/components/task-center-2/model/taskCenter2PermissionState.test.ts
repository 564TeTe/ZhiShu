import assert from 'node:assert/strict';
import test from 'node:test';

import {
  accessModeSupports,
  missingCapabilities,
  recommendedAccessMode,
} from './taskCenter2PermissionState';

test('write and test requirements recommend safe execution', () => {
  assert.equal(recommendedAccessMode(['WRITE_FILE', 'TEST']), 'STANDARD');
  assert.deepEqual(missingCapabilities('READ_ONLY', ['READ_FILE', 'WRITE_FILE', 'TEST']), ['WRITE_FILE', 'TEST']);
  assert.equal(accessModeSupports('STANDARD', ['READ_FILE', 'WRITE_FILE', 'TEST']), true);
});

test('shell or git requirements recommend full tools', () => {
  assert.equal(recommendedAccessMode(['READ_FILE', 'SHELL']), 'FULL');
  assert.equal(recommendedAccessMode(['GIT']), 'FULL');
  assert.equal(accessModeSupports('STANDARD', ['SHELL']), false);
});

test('read-only work keeps the least-privilege recommendation', () => {
  assert.equal(recommendedAccessMode(['READ_FILE', 'SEARCH_CODE']), 'READ_ONLY');
});
