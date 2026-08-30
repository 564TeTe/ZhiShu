import type { ProviderModelsDefinition } from '../../../types/app';
import { authenticatedFetch } from '../../../utils/api';
import type {
  TaskCenter2AgentCatalog,
  TaskCenter2ApprovalMode,
  TaskCenter2ApprovalPolicy,
  TaskCenter2Dashboard,
  TaskCenter2ExecutionPreferences,
  TaskCenter2Executor,
  TaskCenter2Plan,
  TaskCenter2PlanProposal,
  TaskCenter2TaskDetail,
  TaskCenter2TaskPage,
  TaskCenter2WorkOrder,
} from '../model/taskCenter2Model';

type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  message?: unknown;
  code?: unknown;
  error?: { code?: unknown; message?: unknown };
};

const EMPTY_MODELS: ProviderModelsDefinition = { OPTIONS: [], DEFAULT: '' };

class TaskCenter2ApiError extends Error {
  readonly code: string | null;

  constructor(message: string, code: string | null) {
    super(message);
    this.name = 'TaskCenter2ApiError';
    this.code = code;
  }
}

function responseError(body: unknown, status: number, label: string): Error {
  const envelope = body && typeof body === 'object' ? body as ApiEnvelope<unknown> : null;
  const code = envelope?.error?.code ?? envelope?.code;
  return new TaskCenter2ApiError(
    String(envelope?.error?.message ?? envelope?.message ?? `${label}（${status}）`),
    typeof code === 'string' ? code : null,
  );
}

async function readJson<T>(response: Response, label: string): Promise<T> {
  const body = await response.json().catch(() => null) as unknown;
  if (!response.ok) throw responseError(body, response.status, label);
  return body as T;
}

function commandId(prefix: string): string {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `task-center-2-${prefix}-${id}`;
}

export async function fetchTaskCenter2Dashboard(
  projectId: string,
  signal?: AbortSignal,
): Promise<TaskCenter2Dashboard> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/dashboard`,
    { signal },
  );
  return readJson<TaskCenter2Dashboard>(response, '任务状态读取失败');
}

export async function fetchTaskCenter2Plans(
  projectId: string,
  signal?: AbortSignal,
): Promise<TaskCenter2Plan[]> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/plans`,
    { signal },
  );
  return readJson<TaskCenter2Plan[]>(response, '执行步骤读取失败');
}

export async function fetchTaskCenter2Proposals(
  projectId: string,
  signal?: AbortSignal,
): Promise<TaskCenter2PlanProposal[]> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/plans/proposals`,
    { signal },
  );
  return readJson<TaskCenter2PlanProposal[]>(response, '待确认步骤读取失败');
}

export async function fetchTaskCenter2WorkOrders(
  projectId: string,
  signal?: AbortSignal,
): Promise<TaskCenter2WorkOrder[]> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/work-orders`,
    { signal },
  );
  return readJson<TaskCenter2WorkOrder[]>(response, '执行记录读取失败');
}

export async function fetchTaskCenter2History(
  projectId: string,
  signal?: AbortSignal,
): Promise<TaskCenter2TaskPage> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/tasks?archive=ALL&limit=100`,
    { signal },
  );
  return readJson<TaskCenter2TaskPage>(response, '任务历史读取失败');
}

export async function fetchTaskCenter2TaskDetail(
  projectId: string,
  taskId: string,
  signal?: AbortSignal,
): Promise<TaskCenter2TaskDetail> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/tasks/${encodeURIComponent(taskId)}`,
    { signal },
  );
  const detail = await readJson<TaskCenter2TaskDetail>(response, '执行过程读取失败');
  return {
    ...detail,
    attempts: Array.isArray(detail.attempts) ? detail.attempts : [],
    approvals: Array.isArray(detail.approvals) ? detail.approvals : [],
    artifacts: Array.isArray(detail.artifacts) ? detail.artifacts : [],
    events: Array.isArray(detail.events) ? detail.events : [],
    followUps: Array.isArray(detail.followUps) ? detail.followUps : [],
    warnings: Array.isArray(detail.warnings) ? detail.warnings : [],
  };
}

export async function fetchTaskCenter2AgentCatalogs(): Promise<TaskCenter2AgentCatalog[]> {
  const executors: TaskCenter2Executor[] = ['claude', 'codex', 'opencode'];
  return Promise.all(executors.map(async (executor) => {
    try {
      const [modelsResponse, authResponse] = await Promise.all([
        authenticatedFetch(`/api/providers/${executor}/models`),
        authenticatedFetch(`/api/providers/${executor}/auth/status`),
      ]);
      const modelsBody = await modelsResponse.json().catch(() => null) as ApiEnvelope<{
        models?: ProviderModelsDefinition;
      }> | null;
      const authBody = await authResponse.json().catch(() => null) as ApiEnvelope<{
        installed?: boolean;
        authenticated?: boolean;
        email?: string | null;
      }> | null;
      if (!modelsResponse.ok || !authResponse.ok) {
        const failed = !modelsResponse.ok ? modelsResponse : authResponse;
        const failedBody = !modelsResponse.ok ? modelsBody : authBody;
        throw responseError(failedBody, failed.status, 'Agent 状态读取失败');
      }
      return {
        executor,
        installed: Boolean(authBody?.data?.installed),
        authenticated: Boolean(authBody?.data?.authenticated),
        email: authBody?.data?.email ?? null,
        models: modelsBody?.data?.models ?? EMPTY_MODELS,
        error: null,
      };
    } catch (error) {
      return {
        executor,
        installed: false,
        authenticated: false,
        email: null,
        models: EMPTY_MODELS,
        error: error instanceof Error ? error.message : 'Agent 状态读取失败',
      };
    }
  }));
}

export async function updateTaskCenter2ApprovalMode(
  projectId: string,
  mode: TaskCenter2ApprovalMode,
  baseRevision: number,
  clientRequestId: string,
): Promise<TaskCenter2ApprovalPolicy> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/approval-mode`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode, baseRevision, clientRequestId }),
    },
  );
  return readJson<TaskCenter2ApprovalPolicy>(response, '授权模式保存失败');
}

export function isTaskCenter2ApprovalPolicyConflict(error: unknown): boolean {
  return error instanceof TaskCenter2ApiError && error.code === 'APPROVAL_POLICY_CONFLICT';
}

export async function registerTaskCenter2Project(projectId: string): Promise<void> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/registration`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
  );
  await readJson<unknown>(response, '当前项目启用失败');
}

export async function createTaskCenter2Proposal(
  projectId: string,
  objective: string,
  purpose: 'NEW_TASK' | 'REPLAN',
): Promise<TaskCenter2PlanProposal> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/plans/proposals`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ objective, purpose }),
    },
  );
  return readJson<TaskCenter2PlanProposal>(response, '执行方案生成失败');
}

export async function publishTaskCenter2Proposal(
  projectId: string,
  proposal: TaskCenter2PlanProposal,
): Promise<TaskCenter2Plan> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/plans/proposals/${encodeURIComponent(proposal.proposalId)}/publish`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvedNodeKeys: proposal.payload.nodes.map((node) => node.nodeKey) }),
    },
  );
  return readJson<TaskCenter2Plan>(response, '执行方案确认失败');
}

export async function rejectTaskCenter2Proposal(
  projectId: string,
  proposalId: string,
): Promise<void> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/plans/proposals/${encodeURIComponent(proposalId)}/reject`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: '用户要求重新描述目标' }),
    },
  );
  await readJson<unknown>(response, '返回修改失败');
}

export async function claimTaskCenter2WorkOrder(
  projectId: string,
  planId: string,
  nodeKey: string,
  preferences: TaskCenter2ExecutionPreferences,
): Promise<TaskCenter2WorkOrder> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}/work-orders/claims`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planId,
        nodeKey,
        clientRequestId: commandId('claim'),
        ...preferences,
      }),
    },
  );
  return readJson<TaskCenter2WorkOrder>(response, 'Agent 启动失败');
}

export async function decideTaskCenter2Approval(
  projectId: string,
  taskId: string,
  approvalId: string,
  decision: 'APPROVED' | 'DENIED',
): Promise<void> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/tasks/${encodeURIComponent(taskId)}/approvals/${encodeURIComponent(approvalId)}/decision`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, message: decision === 'APPROVED' ? '任务中心 2 用户确认' : '任务中心 2 用户拒绝' }),
    },
  );
  await readJson<unknown>(response, decision === 'APPROVED' ? '授权失败' : '拒绝操作失败');
}

export async function verifyTaskCenter2Report(
  projectId: string,
  workOrderId: string,
  reportId: string,
  decision: 'PASSED' | 'FAILED',
): Promise<void> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/work-orders/${encodeURIComponent(workOrderId)}/verifications`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reportId,
        decision,
        reason: decision === 'PASSED' ? '任务中心 2 已核对系统证据' : '系统证据未满足验收标准',
      }),
    },
  );
  await readJson<unknown>(response, '证据核对失败');
}

export async function acceptTaskCenter2Result(
  projectId: string,
  taskId: string,
  attemptId: string,
): Promise<void> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/tasks/${encodeURIComponent(taskId)}/acceptance`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        attemptId,
        clientRequestId: commandId('accept'),
        decision: 'RESOLVED',
        reason: '任务中心 2 用户验收通过',
      }),
    },
  );
  await readJson<unknown>(response, '结果验收失败');
}

export async function createTaskCenter2FollowUp(
  projectId: string,
  taskId: string,
  parentAttemptId: string,
  feedback: string,
  requestedAcceptance: string,
): Promise<void> {
  const response = await authenticatedFetch(
    `/api/task-center/projects/${encodeURIComponent(projectId)}`
      + `/tasks/${encodeURIComponent(taskId)}/follow-ups`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parentAttemptId,
        clientRequestId: commandId('follow-up'),
        feedback,
        requestedAcceptance,
      }),
    },
  );
  await readJson<unknown>(response, '继续跟进失败');
}

export function isApprovalMode(value: string): value is TaskCenter2ApprovalMode {
  return value === 'MANUAL' || value === 'AUTO_SAFE' || value === 'AUTO_TRUSTED';
}
