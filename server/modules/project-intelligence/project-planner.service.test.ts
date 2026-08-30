import assert from 'node:assert/strict';
import test from 'node:test';

import { runProjectPlanner, type PlannerContextPackage } from './index.js';

test('Planner produces a dependency-aware proposal without publish or execution permissions', () => {
  const context: PlannerContextPackage = {
    packageId: 'package-1', packageType: 'PLANNER',
    version: { stateRevision: 4, planVersion: null, executionWatermark: 9, contextGeneratedAt: '', contextPackageVersion: '1.0' },
    project: { projectId: 'project-1', displayName: 'Demo' },
    state: { goal: { content: 'Ship' }, stage: { content: 'Stage 5' }, blocker: null },
    constraints: [],
  };
  const result = runProjectPlanner(context, '建设 Plan Center');
  const implementation = result.proposal.nodes[0];
  assert.equal(result.proposal.baseStateRevision, 4);
  assert.equal(result.roleVersion, 'project-planner:v2');
  assert.equal(result.proposal.nodes.length, 2);
  assert.equal(result.proposal.nodes.some((node) => node.nodeKey === 'scope'), false);
  assert.deepEqual(implementation?.dependsOn, []);
  assert.deepEqual(implementation?.requiredCapabilities, ['READ_FILE', 'WRITE_FILE', 'TEST']);
  assert.match(implementation?.acceptanceCriteria.join('\n') ?? '', /系统证据/);
  assert.deepEqual(result.proposal.nodes[1]?.dependsOn, ['implement']);
  assert.equal(result.permissions.taskCreate, false);
  assert.equal(result.permissions.runtimeDispatch, false);
  assert.equal(result.permissions.planPublish, false);
});

test('Planner targets the active Plan when generating a replan proposal', () => {
  const context: PlannerContextPackage = {
    packageId: 'package-2', packageType: 'PLANNER',
    version: { stateRevision: 8, planVersion: 3, executionWatermark: 20, contextGeneratedAt: '', contextPackageVersion: '1.0' },
    project: { projectId: 'project-1', displayName: 'Demo' },
    state: { goal: { content: 'Ship' }, stage: { content: 'Stage 5' }, blocker: null },
    activePlan: {
      planId: 'plan-1', versionNumber: 3, name: 'Current', objective: 'Current objective',
      nodes: [
        { nodeKey: 'scope', title: 'Scope', objective: 'Existing scope', executionState: 'COMPLETED' },
        { nodeKey: 'implement-v3', title: 'Implement', objective: 'Old', executionState: 'RUNNING' },
        { nodeKey: 'verify-v3', title: 'Verify', objective: 'Old verify', executionState: 'NOT_READY' },
      ],
    },
    constraints: [],
  };
  const result = runProjectPlanner(context, '修订现有计划');
  assert.equal(result.proposal.planId, 'plan-1');
  assert.equal(result.proposal.basePlanVersion, 3);
  assert.equal(result.proposal.nodes.length, 2);
  assert.equal(result.proposal.nodes[0]?.nodeKey, 'implement-v4');
  assert.equal(result.proposal.nodes[0]?.previousNodeKey, 'implement-v3');
  assert.equal(result.proposal.nodes[1]?.nodeKey, 'verify-v4');
  assert.deepEqual(result.proposal.nodes[1]?.dependsOn, ['implement-v4']);
});

test('Planner starts an independent Plan when purpose is NEW_TASK even if another Plan is active', () => {
  const context: PlannerContextPackage = {
    packageId: 'package-3', packageType: 'PLANNER',
    version: { stateRevision: 9, planVersion: 3, executionWatermark: 21, contextGeneratedAt: '', contextPackageVersion: '1.0' },
    project: { projectId: 'project-1', displayName: 'Demo' },
    state: { goal: { content: 'Ship' }, stage: { content: 'Stage 5' }, blocker: null },
    activePlan: {
      planId: 'plan-1', versionNumber: 3, name: 'Current', objective: 'Current objective',
      nodes: [
        { nodeKey: 'implement-v3', title: 'Implement', objective: 'Old', executionState: 'FAILED' },
        { nodeKey: 'verify-v3', title: 'Verify', objective: 'Old verify', executionState: 'NOT_READY' },
      ],
    },
    constraints: [],
  };

  const result = runProjectPlanner(context, '写一首诗', 'NEW_TASK');

  assert.equal(result.proposal.planId, null);
  assert.equal(result.proposal.basePlanVersion, null);
  assert.equal(result.proposal.nodes[0]?.nodeKey, 'implement');
  assert.equal(result.proposal.nodes[0]?.title, '实施任务目标');
  assert.equal(result.proposal.nodes[0]?.previousNodeKey, undefined);
  assert.deepEqual(result.proposal.nodes[1]?.dependsOn, ['implement']);
  assert.match(result.proposal.creationReason, /独立任务/);
});
