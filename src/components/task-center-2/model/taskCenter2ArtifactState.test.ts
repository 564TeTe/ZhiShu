import assert from 'node:assert/strict';
import test from 'node:test';

import type { TaskCenter2DetailArtifact } from './taskCenter2Model';
import {
  artifactContent,
  artifactPath,
  executionPreset,
  executionPresetPatch,
  groupErrorArtifacts,
  sortArtifactsForDisplay,
} from './taskCenter2ArtifactState';

function artifact(overrides: Partial<TaskCenter2DetailArtifact>): TaskCenter2DetailArtifact {
  return {
    artifactId: 'artifact-1',
    attemptId: 'attempt-1',
    artifactType: 'TEST_REPORT',
    producer: 'NODE_RUNTIME',
    contentPlain: null,
    storagePath: null,
    mimeType: 'text/plain',
    sizeBytes: null,
    hash: null,
    metadata: {},
    createdAt: '2026-08-24T10:00:00Z',
    ...overrides,
  };
}

test('highest execution preset changes both tool scope and approval policy', () => {
  assert.deepEqual(executionPresetPatch('TRUSTED'), {
    accessMode: 'FULL',
    approvalMode: 'AUTO_TRUSTED',
  });
  assert.equal(executionPreset({ accessMode: 'FULL', approvalMode: 'MANUAL' }), 'CUSTOM');
  assert.equal(executionPreset({ accessMode: 'FULL', approvalMode: 'AUTO_TRUSTED' }), 'TRUSTED');
});

test('summary is promoted ahead of same-attempt supporting evidence', () => {
  const sorted = sortArtifactsForDisplay([
    artifact({ artifactId: 'test', artifactType: 'TEST_REPORT' }),
    artifact({ artifactId: 'summary', artifactType: 'SUMMARY' }),
    artifact({ artifactId: 'change', artifactType: 'FILE_CHANGE' }),
  ]);
  assert.deepEqual(sorted.map((item) => item.artifactId), ['summary', 'change', 'test']);
});

test('artifact path only uses explicit project file metadata and JSON is formatted', () => {
  assert.equal(artifactPath(artifact({
    storagePath: 'opaque://artifact/1',
    metadata: { path: 'src/main.ts' },
  })), 'src/main.ts');
  assert.equal(artifactPath(artifact({ storagePath: 'opaque://artifact/1' })), null);
  assert.equal(artifactContent(artifact({ contentPlain: '{"passed":true,"count":2}' })), [
    '{',
    '  "passed": true,',
    '  "count": 2',
    '}',
  ].join('\n'));
});

test('repeated runtime diagnostics are grouped and kept separate from actionable failures', () => {
  const grouped = groupErrorArtifacts([
    artifact({ artifactId: 'timeout-1', artifactType: 'ERROR_REPORT', contentPlain: 'Approval timed out and was denied by default' }),
    artifact({ artifactId: 'timeout-2', artifactType: 'ERROR_REPORT', contentPlain: 'Approval timed out and was denied by default' }),
    artifact({ artifactId: 'blocked-file', artifactType: 'ERROR_REPORT', contentPlain: 'Error: Access to "file:" protocol is blocked. Attempted URL: file:///D:/work/index.html' }),
    artifact({ artifactId: 'blocked-file-copy', artifactType: 'ERROR_REPORT', contentPlain: 'Error: Access to "file:" protocol is blocked. Attempted URL: file:///E:/other/index.html' }),
    artifact({ artifactId: 'real-error', artifactType: 'ERROR_REPORT', contentPlain: 'Build failed: src/app.ts has a syntax error' }),
  ]);

  assert.equal(grouped.length, 3);
  assert.equal(grouped.find((group) => group.key.includes('approval timed out'))?.artifacts.length, 2);
  assert.equal(grouped.find((group) => group.key.includes('file://<path>'))?.artifacts.length, 2);
  assert.equal(grouped.filter((group) => group.category === 'runtime-diagnostic').length, 2);
  assert.equal(grouped.filter((group) => group.category === 'actionable').length, 1);
});
