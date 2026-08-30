import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  acceptTaskCenter2Result,
  claimTaskCenter2WorkOrder,
  createTaskCenter2FollowUp,
  createTaskCenter2Proposal,
  decideTaskCenter2Approval,
  fetchTaskCenter2AgentCatalogs,
  fetchTaskCenter2Dashboard,
  fetchTaskCenter2History,
  fetchTaskCenter2Plans,
  fetchTaskCenter2Proposals,
  fetchTaskCenter2WorkOrders,
  isApprovalMode,
  isTaskCenter2ApprovalPolicyConflict,
  publishTaskCenter2Proposal,
  registerTaskCenter2Project,
  rejectTaskCenter2Proposal,
  updateTaskCenter2ApprovalMode,
  verifyTaskCenter2Report,
} from '../api/taskCenter2Api';
import {
  EMPTY_TASK_CENTER_2_SNAPSHOT,
  type TaskCenter2AccessMode,
  type TaskCenter2AgentCatalog,
  type TaskCenter2ApprovalMode,
  type TaskCenter2ApprovalPolicy,
  type TaskCenter2ExecutionPreferences,
  type TaskCenter2Executor,
  type TaskCenter2Snapshot,
  type TaskCenter2Task,
  type TaskCenter2WorkflowStage,
  type TaskCenter2WorkOrder,
} from '../model/taskCenter2Model';
import {
  missingCapabilities as findMissingCapabilities,
  recommendedAccessMode as findRecommendedAccessMode,
} from '../model/taskCenter2PermissionState';
import {
  createTaskCenter2ApprovalSaveJob,
  resolveTaskCenter2ApprovalSaveRevision,
  retryTaskCenter2ApprovalSaveJob,
  type TaskCenter2ApprovalSaveJob,
} from '../model/taskCenter2ApprovalSaveState';
import { selectCurrentPlanWorkOrders, selectReadyPlanNode } from '../model/taskCenter2WorkspaceState';

const ACTIVE_WORK_ORDER_STATUSES = new Set([
  'CLAIMED', 'DISPATCHING', 'DISPATCHED', 'RUNNING', 'WAITING_APPROVAL', 'AWAITING_VERIFICATION',
]);

const FAILED_WORK_ORDER_STATUSES = new Set(['REJECTED', 'FAILED', 'LOST', 'ABORTED']);
const TERMINAL_ATTEMPT_STATUSES = new Set(['SUCCEEDED', 'FAILED', 'LOST', 'ABORTED']);

const DEFAULT_PREFERENCES: TaskCenter2ExecutionPreferences = {
  executor: 'claude',
  modelAlias: '',
  accessMode: 'STANDARD',
  approvalMode: 'MANUAL',
};

function approvalModeRequestId(): string {
  const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `task-center-2-approval-${id}`;
}

function storageKey(projectId: string): string {
  return `zhishu.task-center-2.preferences.${projectId}`;
}

function readPreferences(projectId: string): TaskCenter2ExecutionPreferences {
  try {
    const parsed = JSON.parse(localStorage.getItem(storageKey(projectId)) ?? '{}') as Record<string, unknown>;
    const executor = ['claude', 'codex', 'opencode'].includes(String(parsed.executor))
      ? parsed.executor as TaskCenter2Executor
      : DEFAULT_PREFERENCES.executor;
    const requestedAccess = ['READ_ONLY', 'STANDARD', 'FULL'].includes(String(parsed.accessMode))
      ? parsed.accessMode as TaskCenter2AccessMode
      : DEFAULT_PREFERENCES.accessMode;
    return {
      executor,
      modelAlias: typeof parsed.modelAlias === 'string' ? parsed.modelAlias : '',
      accessMode: executor === 'opencode' ? 'READ_ONLY' : requestedAccess,
      approvalMode: executor === 'opencode'
        ? 'MANUAL'
        : typeof parsed.approvalMode === 'string' && isApprovalMode(parsed.approvalMode)
        ? parsed.approvalMode
        : DEFAULT_PREFERENCES.approvalMode,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function newest<T>(values: T[], dateOf: (value: T) => string): T[] {
  return [...values].sort((left, right) => Date.parse(dateOf(right)) - Date.parse(dateOf(left)));
}

function actionErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '操作失败，请重试';
  if (/Verification Gate requires Runtime-observed System Evidence/i.test(message)) {
    return '当前结果只有 Agent 自述，没有 Runtime 实际观察到的系统证据，因此不能通过。请标记为不通过，再调整 Agent、权限或执行方案。';
  }
  if (/Approval is no longer pending/i.test(message)) {
    return '这次权限请求已经过期或已被处理，页面已移除旧请求并刷新最新执行状态。';
  }
  if (/Follow-up requires the current terminal Attempt and an open task/i.test(message)) {
    return '当前执行状态已经变化，无法从这一轮继续跟进。页面已刷新，请按最新任务状态操作。';
  }
  if (/timed?\s*out|timeout|aborted due to timeout/i.test(message)) {
    return '执行服务响应超时。页面已核对最新状态；未完成的输入和选择均已保留，请确认当前步骤后再重试。';
  }
  return message;
}

export function useTaskCenter2Workspace(projectId: string) {
  const [snapshot, setSnapshot] = useState<TaskCenter2Snapshot>(EMPTY_TASK_CENTER_2_SNAPSHOT);
  const [catalogs, setCatalogs] = useState<TaskCenter2AgentCatalog[]>([]);
  const [historyTasks, setHistoryTasks] = useState<TaskCenter2Task[]>([]);
  const [preferences, setPreferencesState] = useState<TaskCenter2ExecutionPreferences>(() => readPreferences(projectId));
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [approvalModeSync, setApprovalModeSync] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [approvalModeError, setApprovalModeError] = useState<string | null>(null);
  const [ignoredApprovalIds, setIgnoredApprovalIds] = useState<Set<string>>(() => new Set());
  const refreshVersion = useRef(0);
  const historyVersion = useRef(0);
  const historyLoaded = useRef(false);
  const actionInFlight = useRef(false);
  const liveRefreshInFlight = useRef(false);
  const approvalSaveVersion = useRef(0);
  const approvalSaveEpoch = useRef(0);
  const approvalSaveChain = useRef<Promise<void>>(Promise.resolve());
  const approvalPolicyRef = useRef<TaskCenter2ApprovalPolicy | null>(null);
  const approvalRetryRef = useRef<TaskCenter2ApprovalSaveJob | null>(null);

  const refresh = useCallback(async (signal?: AbortSignal, quiet = false) => {
    const version = ++refreshVersion.current;
    if (!quiet) setLoading(true);
    const dashboardResult = await Promise.allSettled([
      fetchTaskCenter2Dashboard(projectId, signal),
      fetchTaskCenter2Plans(projectId, signal),
      fetchTaskCenter2Proposals(projectId, signal),
      fetchTaskCenter2WorkOrders(projectId, signal),
    ]);
    if (signal?.aborted || version !== refreshVersion.current) return;
    const [dashboard, plans, proposals, workOrders] = dashboardResult;
    if (dashboard.status === 'rejected') {
      setReadError(dashboard.reason instanceof Error ? dashboard.reason.message : '任务中心读取失败');
      setLoading(false);
      return;
    }
    const unregistered = dashboard.value.unavailableReason === 'PROJECT_NOT_REGISTERED';
    approvalPolicyRef.current = dashboard.value.approvalPolicy;
    const secondaryFailure = dashboardResult.slice(1).find((result) => result.status === 'rejected');
    if (!unregistered && secondaryFailure?.status === 'rejected') {
      setReadError(secondaryFailure.reason instanceof Error ? secondaryFailure.reason.message : '部分任务数据读取失败');
    } else {
      setReadError(null);
    }
    setSnapshot((current) => ({
      dashboard: dashboard.value,
      plans: plans.status === 'fulfilled' ? plans.value : current.plans,
      proposals: proposals.status === 'fulfilled' ? proposals.value : current.proposals,
      workOrders: workOrders.status === 'fulfilled' ? workOrders.value : current.workOrders,
    }));
    if (!historyLoaded.current) setHistoryTasks(dashboard.value.tasks);
    setLoading(false);
  }, [projectId]);

  const refreshLive = useCallback(async () => {
    if (actionInFlight.current || liveRefreshInFlight.current) return;
    liveRefreshInFlight.current = true;
    const version = ++refreshVersion.current;
    try {
      const results = await Promise.allSettled([
        fetchTaskCenter2Dashboard(projectId),
        fetchTaskCenter2WorkOrders(projectId),
      ]);
      if (version !== refreshVersion.current || actionInFlight.current) return;
      const [dashboard, workOrders] = results;
      if (dashboard.status === 'rejected') {
        setReadError(dashboard.reason instanceof Error ? dashboard.reason.message : '任务状态刷新失败');
        return;
      }
      setReadError(workOrders.status === 'rejected'
        ? workOrders.reason instanceof Error ? workOrders.reason.message : '执行记录刷新失败'
        : null);
      approvalPolicyRef.current = dashboard.value.approvalPolicy;
      setSnapshot((current) => ({
        ...current,
        dashboard: dashboard.value,
        workOrders: workOrders.status === 'fulfilled' ? workOrders.value : current.workOrders,
      }));
      if (!historyLoaded.current) setHistoryTasks(dashboard.value.tasks);
    } finally {
      liveRefreshInFlight.current = false;
    }
  }, [projectId]);

  const loadHistory = useCallback(async () => {
    const version = ++historyVersion.current;
    setHistoryLoading(true);
    try {
      const history = await fetchTaskCenter2History(projectId);
      if (version !== historyVersion.current) return;
      historyLoaded.current = true;
      setHistoryTasks(history.items);
    } catch (historyError) {
      if (version !== historyVersion.current) return;
      setReadError(historyError instanceof Error ? historyError.message : '任务历史读取失败');
    } finally {
      if (version === historyVersion.current) setHistoryLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    const controller = new AbortController();
    setSnapshot(EMPTY_TASK_CENTER_2_SNAPSHOT);
    setHistoryTasks([]);
    historyVersion.current += 1;
    historyLoaded.current = false;
    setHistoryLoading(false);
    setSelectedPlanId(null);
    setPreferencesState(readPreferences(projectId));
    setReadError(null);
    setActionError(null);
    setApprovalModeSync('idle');
    setApprovalModeError(null);
    approvalSaveEpoch.current += 1;
    approvalSaveVersion.current += 1;
    approvalSaveChain.current = Promise.resolve();
    approvalPolicyRef.current = null;
    approvalRetryRef.current = null;
    setIgnoredApprovalIds(new Set());
    void refresh(controller.signal);
    const interval = window.setInterval(() => void refreshLive(), 8_000);
    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [projectId, refresh, refreshLive]);

  useEffect(() => {
    let current = true;
    void fetchTaskCenter2AgentCatalogs().then((nextCatalogs) => {
      if (current) setCatalogs(nextCatalogs);
    });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    const catalog = catalogs.find((candidate) => candidate.executor === preferences.executor);
    if (!catalog || preferences.modelAlias) return;
    const fallbackModel = catalog.models.DEFAULT || catalog.models.OPTIONS[0]?.value || '';
    if (fallbackModel) setPreferencesState((current) => ({ ...current, modelAlias: fallbackModel }));
  }, [catalogs, preferences.executor, preferences.modelAlias]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey(projectId), JSON.stringify(preferences));
    } catch {
      // The selection still works for this session when storage is unavailable.
    }
  }, [preferences, projectId]);

  const persistApprovalMode = useCallback((
    mode: TaskCenter2ApprovalMode,
    retryJob?: TaskCenter2ApprovalSaveJob,
  ) => {
    const version = ++approvalSaveVersion.current;
    const epoch = approvalSaveEpoch.current;
    const job = retryJob ?? createTaskCenter2ApprovalSaveJob(mode, approvalModeRequestId());
    setApprovalModeSync('saving');
    setApprovalModeError(null);
    const request = approvalSaveChain.current
      .catch(() => undefined)
      .then(async () => {
        if (epoch !== approvalSaveEpoch.current) return;
        const currentPolicy = approvalPolicyRef.current;
        if (!currentPolicy || !Number.isSafeInteger(currentPolicy.revision) || currentPolicy.revision < 1) {
          throw new Error('项目授权策略版本尚未就绪；请刷新页面，或在维护窗口重新加载 3001 服务。');
        }
        const baseRevision = resolveTaskCenter2ApprovalSaveRevision(job, currentPolicy.revision);
        const policy = await updateTaskCenter2ApprovalMode(
          projectId, mode, baseRevision, job.clientRequestId,
        );
        if (epoch !== approvalSaveEpoch.current) return;
        approvalPolicyRef.current = policy;
        setSnapshot((current) => current.dashboard ? {
          ...current,
          dashboard: { ...current.dashboard, approvalPolicy: policy },
        } : current);
      });
    approvalSaveChain.current = request.then(() => undefined, () => undefined);
    void request.then(() => {
      if (epoch !== approvalSaveEpoch.current || version !== approvalSaveVersion.current) return;
      approvalRetryRef.current = null;
      setApprovalModeSync('saved');
    }).catch((error) => {
      if (epoch !== approvalSaveEpoch.current || version !== approvalSaveVersion.current) return;
      job.conflict = isTaskCenter2ApprovalPolicyConflict(error);
      approvalRetryRef.current = job;
      setApprovalModeSync('error');
      setApprovalModeError(job.conflict
        ? '授权策略已在另一个页面更新。页面正在读取最新版本，请确认后重试。'
        : error instanceof Error ? error.message : '授权模式保存失败');
      if (job.conflict) void refresh(undefined, true);
    });
  }, [projectId, refresh]);

  const retryApprovalMode = useCallback(() => {
    const failed = approvalRetryRef.current;
    if (!failed) {
      persistApprovalMode(preferences.approvalMode);
      return;
    }
    if (failed.conflict) {
      const retryJob = retryTaskCenter2ApprovalSaveJob(failed, approvalModeRequestId());
      void refresh(undefined, true).then(() => persistApprovalMode(retryJob.mode, retryJob));
      return;
    }
    const retryJob = retryTaskCenter2ApprovalSaveJob(failed, approvalModeRequestId());
    persistApprovalMode(retryJob.mode, retryJob);
  }, [persistApprovalMode, preferences.approvalMode, refresh]);

  const setPreferences = useCallback((patch: Partial<TaskCenter2ExecutionPreferences>) => {
    const executor = patch.executor ?? preferences.executor;
    const nextApprovalMode = executor === 'opencode'
      ? 'MANUAL'
      : patch.approvalMode ?? preferences.approvalMode;
    setPreferencesState((current) => {
      const executorChanged = patch.executor !== undefined && patch.executor !== current.executor;
      return {
        ...current,
        ...patch,
        executor,
        modelAlias: executorChanged ? '' : (patch.modelAlias ?? current.modelAlias),
        accessMode: executor === 'opencode' ? 'READ_ONLY' : (patch.accessMode ?? current.accessMode),
        approvalMode: nextApprovalMode,
      };
    });
    if (nextApprovalMode !== snapshot.dashboard?.approvalPolicy?.mode) {
      persistApprovalMode(nextApprovalMode);
    }
  }, [persistApprovalMode, preferences, snapshot.dashboard?.approvalPolicy?.mode]);

  const runAction = useCallback(async (
    name: string,
    action: () => Promise<unknown>,
    onError?: (error: unknown) => void,
  ): Promise<boolean> => {
    if (actionInFlight.current) return false;
    actionInFlight.current = true;
    setBusyAction(name);
    setActionError(null);
    try {
      await action();
      await refresh(undefined, true);
      return true;
    } catch (caughtError) {
      onError?.(caughtError);
      await refresh(undefined, true);
      setActionError(actionErrorMessage(caughtError));
      return false;
    } finally {
      actionInFlight.current = false;
      setBusyAction(null);
    }
  }, [refresh]);

  const proposals = useMemo(() => newest(snapshot.proposals, (value) => value.createdAt), [snapshot.proposals]);
  const plans = useMemo(() => newest(snapshot.plans, (value) => value.publishedAt), [snapshot.plans]);
  const workOrders = useMemo(() => newest(snapshot.workOrders, (value) => value.updatedAt), [snapshot.workOrders]);
  const pendingProposal = proposals.find((proposal) => proposal.status === 'PENDING_APPROVAL') ?? null;
  const activePlan = pendingProposal?.planId
    ? plans.find((plan) => plan.planId === pendingProposal.planId) ?? plans[0] ?? null
    : plans.find((plan) => plan.planId === selectedPlanId) ?? plans[0] ?? null;
  const planWorkOrders = selectCurrentPlanWorkOrders(activePlan, workOrders);
  const planTaskIds = new Set(planWorkOrders.map((workOrder) => workOrder.taskId));
  const inFlightWorkOrder = planWorkOrders.find((workOrder) => ACTIVE_WORK_ORDER_STATUSES.has(workOrder.status)) ?? null;
  const activeWorkOrder = inFlightWorkOrder
    ?? planWorkOrders[0]
    ?? null;
  const pendingApproval = snapshot.dashboard?.approvals.find((approval) => {
    if (ignoredApprovalIds.has(approval.approvalId)) return false;
    const expiresAt = Date.parse(approval.expiresAt);
    if (Number.isFinite(expiresAt) && expiresAt <= Date.now()) return false;
    const task = snapshot.dashboard?.tasks.find((candidate) => candidate.taskId === approval.taskId);
    const belongsToSelectedPlan = !activePlan || planTaskIds.has(approval.taskId);
    return belongsToSelectedPlan
      && (!task || task.attemptId === approval.attemptId && task.attemptStatus === 'WAITING_APPROVAL');
  }) ?? null;
  const reportToVerify = planWorkOrders
    .filter((workOrder) => workOrder.status === 'AWAITING_VERIFICATION')
    .flatMap((workOrder) => workOrder.reports.map((report) => ({ workOrder, report })))
    .find(({ report }) => report.verificationId === null) ?? null;
  const taskToAccept = snapshot.dashboard?.tasks.find((task) => (
    (!activePlan || planTaskIds.has(task.taskId))
    && task.resolutionStatus === 'WAITING_ACCEPTANCE'
    && Boolean(task.attemptId)
  )) ?? null;
  const taskToFollowUp = snapshot.dashboard?.tasks.find((task) => (
    (!activePlan || planTaskIds.has(task.taskId))
    && TERMINAL_ATTEMPT_STATUSES.has(task.attemptStatus)
    && Boolean(task.attemptId)
    && !['RESOLVED', 'CLOSED'].includes(task.resolutionStatus)
  )) ?? null;
  const failedWorkOrder = planWorkOrders.find((workOrder) => FAILED_WORK_ORDER_STATUSES.has(workOrder.status)) ?? null;
  const readyNode = selectReadyPlanNode(activePlan, planWorkOrders, Boolean(
    pendingProposal || inFlightWorkOrder || pendingApproval || reportToVerify || taskToFollowUp || failedWorkOrder,
  ));
  const completedNodeCount = activePlan?.nodes.filter((node) => {
    const workOrder = planWorkOrders.find((candidate) => candidate.nodeKey === node.nodeKey);
    return workOrder?.status === 'VERIFIED';
  }).length ?? 0;

  const stage: TaskCenter2WorkflowStage = pendingProposal
    ? 'PLAN'
    : reportToVerify || taskToAccept
      ? 'VERIFY'
      : pendingApproval || activeWorkOrder && ACTIVE_WORK_ORDER_STATUSES.has(activeWorkOrder.status) || readyNode
        ? 'EXECUTE'
        : activePlan
          ? 'VERIFY'
          : 'DESCRIBE';

  const selectedCatalog = catalogs.find((catalog) => catalog.executor === preferences.executor) ?? null;
  const missingCapabilities = readyNode
    ? findMissingCapabilities(preferences.accessMode, readyNode.requiredCapabilities)
    : [];
  const recommendedAccessMode = readyNode
    ? findRecommendedAccessMode(readyNode.requiredCapabilities)
    : preferences.accessMode;
  const canDispatch = Boolean(
    selectedCatalog?.installed
    && selectedCatalog.authenticated
    && preferences.modelAlias
    && readyNode
    && missingCapabilities.length === 0
  );
  const newTaskBlocker = !snapshot.dashboard
    ? '正在读取项目状态'
    : snapshot.dashboard.unavailableReason
      ? '执行服务尚未就绪'
      : snapshot.dashboard.capabilities?.independentTaskPlans !== true
        ? '任务服务升级尚未载入；重启 3001 服务后即可使用'
        : pendingProposal
          ? '请先确认或退回当前待确认方案'
          : pendingApproval
            ? '请先处理当前权限请求'
            : reportToVerify
              ? '请先完成当前执行证据核对'
              : inFlightWorkOrder
                ? '当前 Agent 执行结束后即可新建任务'
                : null;
  const canCreateNewTask = newTaskBlocker === null;

  return {
    snapshot,
    catalogs,
    historyTasks,
    preferences,
    selectedCatalog,
    loading,
    historyLoading,
    busyAction,
    approvalModeSync,
    approvalModeError,
    error: actionError ?? readError,
    proposals,
    plans,
    workOrders,
    pendingProposal,
    activePlan,
    activeWorkOrder,
    pendingApproval,
    reportToVerify,
    taskToAccept,
    taskToFollowUp,
    readyNode,
    failedWorkOrder,
    completedNodeCount,
    stage,
    canDispatch,
    canCreateNewTask,
    newTaskBlocker,
    missingCapabilities,
    recommendedAccessMode,
    setPreferences,
    retryApprovalMode,
    selectPlan: (planId: string) => setSelectedPlanId(planId),
    clearError: () => {
      setActionError(null);
      setReadError(null);
    },
    refresh: () => {
      setActionError(null);
      return refresh();
    },
    loadHistory,
    registerProject: () => runAction('register', () => registerTaskCenter2Project(projectId)),
    createProposal: (objective: string, purpose: 'NEW_TASK' | 'REPLAN') => runAction('create-proposal', () => (
      createTaskCenter2Proposal(projectId, objective, purpose)
    )),
    publishProposal: () => pendingProposal && runAction('publish-proposal', async () => {
      const published = await publishTaskCenter2Proposal(projectId, pendingProposal);
      setSelectedPlanId(published.planId);
      return published;
    }),
    rejectProposal: () => pendingProposal && runAction('reject-proposal', () => (
      rejectTaskCenter2Proposal(projectId, pendingProposal.proposalId)
    )),
    dispatchReadyNode: () => activePlan && readyNode && runAction('dispatch', () => (
      claimTaskCenter2WorkOrder(projectId, activePlan.planId, readyNode.nodeKey, preferences)
    )),
    decideApproval: (decision: 'APPROVED' | 'DENIED') => {
      if (!pendingApproval) return false;
      const approval = pendingApproval;
      return runAction('approval', async () => {
        await decideTaskCenter2Approval(projectId, approval.taskId, approval.approvalId, decision);
        setIgnoredApprovalIds((current) => new Set(current).add(approval.approvalId));
      }, (error) => {
        const message = error instanceof Error ? error.message : '';
        if (/Approval is no longer pending/i.test(message)) {
          setIgnoredApprovalIds((current) => new Set(current).add(approval.approvalId));
        }
      });
    },
    verifyReport: (decision: 'PASSED' | 'FAILED') => reportToVerify && runAction('verify', () => (
      verifyTaskCenter2Report(
        projectId,
        reportToVerify.workOrder.workOrderId,
        reportToVerify.report.reportId,
        decision,
      )
    )),
    acceptResult: () => taskToAccept?.attemptId && runAction('accept', () => (
      acceptTaskCenter2Result(projectId, taskToAccept.taskId, taskToAccept.attemptId as string)
    )),
    followUp: (feedback: string, requestedAcceptance: string) => (
      taskToFollowUp?.attemptId
        ? runAction('follow-up', () => createTaskCenter2FollowUp(
          projectId,
          taskToFollowUp.taskId,
          taskToFollowUp.attemptId as string,
          feedback,
          requestedAcceptance,
        ))
        : Promise.resolve(false)
    ),
  };
}

export type TaskCenter2Workspace = ReturnType<typeof useTaskCenter2Workspace>;
export type TaskCenter2CurrentWorkOrder = TaskCenter2WorkOrder;
