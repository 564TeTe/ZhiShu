import assert from 'node:assert/strict';
import test from 'node:test';

import type { TaskCenter2Plan, TaskCenter2WorkOrder } from './taskCenter2Model';
import { selectCurrentPlanWorkOrders, selectReadyPlanNode } from './taskCenter2WorkspaceState';

const plan: TaskCenter2Plan = {
  planId: 'plan-1',
  projectId: 'project-1',
  currentVersionId: 'version-2',
  name: '当前方案',
  status: 'ACTIVE',
  versionNumber: 2,
  objective: '完成当前目标',
  publishedAt: '2026-08-22T00:00:00.000Z',
  nodes: [
    {
      nodeKey: 'scope', title: '确认范围', objective: '确认范围', acceptanceCriteria: [], priority: 30,
      requiredCapabilities: ['READ_FILE'], requiresHumanApproval: false, executable: true,
      capabilityWarnings: [], executionState: 'READY', dependsOn: [],
    },
    {
      nodeKey: 'implement', title: '实施变更', objective: '实施变更', acceptanceCriteria: [], priority: 20,
      requiredCapabilities: ['WRITE_FILE'], requiresHumanApproval: false, executable: true,
      capabilityWarnings: [], executionState: 'BLOCKED', dependsOn: ['scope'],
    },
    {
      nodeKey: 'verify', title: '验证结果', objective: '验证结果', acceptanceCriteria: [], priority: 10,
      requiredCapabilities: ['TEST'], requiresHumanApproval: false, executable: true,
      capabilityWarnings: [], executionState: 'BLOCKED', dependsOn: ['implement'],
    },
  ],
};

function workOrder(overrides: Partial<TaskCenter2WorkOrder>): TaskCenter2WorkOrder {
  return {
    workOrderId: 'work-order-1', projectId: 'project-1', planId: 'plan-1', planVersionId: 'version-2',
    nodeKey: 'scope', title: '确认范围', objective: '确认范围', acceptanceCriteria: [],
    requiredCapabilities: ['READ_FILE'], createdAt: '2026-08-22T00:00:00.000Z', status: 'VERIFIED',
    statusReason: null, updatedAt: '2026-08-22T00:00:00.000Z', taskId: 'task-1',
    initialAttemptId: 'attempt-1', reports: [], ...overrides,
  };
}

test('current workflow excludes work orders from older versions of the same plan', () => {
  const current = workOrder({ workOrderId: 'current', planVersionId: 'version-2' });
  const historical = workOrder({ workOrderId: 'historical', planVersionId: 'version-1' });
  assert.deepEqual(selectCurrentPlanWorkOrders(plan, [historical, current]), [current]);
});

test('a failed current work order blocks every later node', () => {
  const rejected = workOrder({ status: 'REJECTED' });
  assert.equal(selectReadyPlanNode(plan, [rejected], true), null);
});

test('the next node becomes ready only after earlier and explicit dependencies are verified', () => {
  const scope = workOrder({ workOrderId: 'scope', nodeKey: 'scope' });
  const implement = workOrder({ workOrderId: 'implement', nodeKey: 'implement' });
  assert.equal(selectReadyPlanNode(plan, [scope], false)?.nodeKey, 'implement');
  assert.equal(selectReadyPlanNode(plan, [scope, implement], false)?.nodeKey, 'verify');
});
