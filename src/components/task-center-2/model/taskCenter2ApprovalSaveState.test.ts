import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createTaskCenter2ApprovalSaveJob,
  resolveTaskCenter2ApprovalSaveRevision,
  retryTaskCenter2ApprovalSaveJob,
} from './taskCenter2ApprovalSaveState';

test('rapid approval changes consume the revision returned by the preceding queued save', () => {
  const jobs = [
    createTaskCenter2ApprovalSaveJob('AUTO_SAFE', 'request-1'),
    createTaskCenter2ApprovalSaveJob('AUTO_TRUSTED', 'request-2'),
    createTaskCenter2ApprovalSaveJob('MANUAL', 'request-3'),
  ];

  let currentRevision = 4;
  const consumedRevisions = jobs.map((job) => {
    const baseRevision = resolveTaskCenter2ApprovalSaveRevision(job, currentRevision);
    currentRevision += 1;
    return baseRevision;
  });

  assert.deepEqual(consumedRevisions, [4, 5, 6]);
});

test('ambiguous transport failure retries the same revision and idempotency key', () => {
  const failed = createTaskCenter2ApprovalSaveJob('AUTO_SAFE', 'stable-request');
  resolveTaskCenter2ApprovalSaveRevision(failed, 8);

  const retry = retryTaskCenter2ApprovalSaveJob(failed, 'unused-request');

  assert.equal(retry, failed);
  assert.equal(retry.clientRequestId, 'stable-request');
  assert.equal(resolveTaskCenter2ApprovalSaveRevision(retry, 9), 8);
});

test('revision conflict retries from the refreshed policy with a new idempotency key', () => {
  const failed = createTaskCenter2ApprovalSaveJob('AUTO_TRUSTED', 'stale-request');
  resolveTaskCenter2ApprovalSaveRevision(failed, 10);
  failed.conflict = true;

  const retry = retryTaskCenter2ApprovalSaveJob(failed, 'fresh-request');

  assert.notEqual(retry, failed);
  assert.equal(retry.clientRequestId, 'fresh-request');
  assert.equal(resolveTaskCenter2ApprovalSaveRevision(retry, 12), 12);
});
