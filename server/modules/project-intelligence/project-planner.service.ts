export type PlannerContextPackage = {
  packageId: string;
  packageType: 'PLANNER';
  version: {
    stateRevision: number;
    planVersion: number | null;
    executionWatermark: number;
    contextGeneratedAt: string;
    contextPackageVersion: '1.0';
  };
  project: { projectId: string; displayName: string };
  state: { goal: { content: string } | null; stage: { content: string } | null; blocker: string | null };
  activePlan?: {
    planId: string;
    versionNumber: number;
    name: string;
    objective: string;
    nodes: Array<{ nodeKey: string; title: string; objective: string; executionState: string }>;
  } | null;
  constraints: Array<{ content: string }>;
};

const PLANNER_PERMISSIONS = {
  readPrebuiltContext: true,
  generatePlanProposal: true,
  shell: false,
  filesystemWrite: false,
  taskCreate: false,
  runtimeDispatch: false,
  planPublish: false,
} as const;

/** Generates a typed, non-authoritative plan proposal without creating Tasks or publishing a Plan Version. */
export function runProjectPlanner(
  context: PlannerContextPackage,
  objective: string,
  purpose: 'NEW_TASK' | 'REPLAN' = 'REPLAN',
) {
  const normalizedObjective = objective.trim();
  if (!normalizedObjective) throw new Error('Planner objective is required.');
  if (context.packageType !== 'PLANNER' || context.version.contextPackageVersion !== '1.0') {
    throw new Error('Project Planner requires PlannerContextPackageV1.');
  }
  const basePlan = purpose === 'REPLAN' ? context.activePlan : null;
  const activeNodes = basePlan?.nodes ?? [];
  const implementationPrevious = activeNodes.find((node) => node.nodeKey.startsWith('implement'))?.nodeKey;
  const verificationPrevious = activeNodes.find((node) => node.nodeKey.startsWith('verify'))?.nodeKey;
  const nextVersion = (basePlan?.versionNumber ?? 0) + 1;
  const implementationKey = basePlan ? `implement-v${nextVersion}` : 'implement';
  const verificationKey = basePlan ? `verify-v${nextVersion}` : 'verify';
  return {
    roleVersion: 'project-planner:v2' as const,
    promptVersion: 'project-planner-prompt:v2' as const,
    permissions: PLANNER_PERMISSIONS,
    proposal: {
      schemaVersion: '1.0',
      name: normalizedObjective.slice(0, 80),
      objective: normalizedObjective,
      creationReason: purpose === 'NEW_TASK'
        ? '由 project-planner:v2 创建独立任务方案，等待用户批准；不会继承或覆盖当前任务方案。'
        : '由 project-planner:v2 调整当前任务方案，等待用户批准；旧执行记录继续保留。',
      planId: basePlan?.planId ?? null,
      baseStateRevision: context.version.stateRevision,
      basePlanVersion: basePlan?.versionNumber ?? null,
      contextPackageId: context.packageId,
      provider: 'zhishu-grounded',
      model: 'grounded-planner-v1',
      permissions: PLANNER_PERMISSIONS,
      nodes: [
        {
          nodeKey: implementationKey, title: purpose === 'NEW_TASK' ? '实施任务目标' : '实施目标变更', objective: normalizedObjective,
          scope: [], acceptanceCriteria: [
            '实现结果满足目标与已确认范围',
            '相关测试通过且系统证据可追溯',
          ], priority: 20,
          requiredCapabilities: ['READ_FILE', 'WRITE_FILE', 'TEST'],
          requiresHumanApproval: true,
          dependsOn: [],
          ...(implementationPrevious
            ? { relationType: 'SUPERSEDED', previousNodeKey: implementationPrevious }
            : {}),
        },
        {
          nodeKey: verificationKey, title: '验证并整理证据', objective: '运行验证并形成可追溯证据。',
          scope: [], acceptanceCriteria: ['相关测试通过', '验证结果与证据可追溯'], priority: 10,
          requiredCapabilities: ['TEST'], requiresHumanApproval: false, dependsOn: [implementationKey],
          ...(verificationPrevious
            ? { relationType: 'SUPERSEDED', previousNodeKey: verificationPrevious }
            : {}),
        },
      ],
    },
  };
}
