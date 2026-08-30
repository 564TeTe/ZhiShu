import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  Boxes,
  Check,
  CheckCircle2,
  ChevronRight,
  Circle,
  FileCheck2,
  History,
  LoaderCircle,
  ListChecks,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Target,
  TerminalSquare,
} from 'lucide-react';

import { cn } from '../../../lib/utils';
import { Button } from '../../../shared/view/ui';
import type { Project } from '../../../types/app';
import { useTaskCenter2ExecutionDetail } from '../hooks/useTaskCenter2ExecutionDetail';
import { useTaskCenter2Workspace } from '../hooks/useTaskCenter2Workspace';
import { taskObjectiveProblem } from '../model/taskCenter2ComposerState';
import type { TaskCenter2Plan, TaskCenter2WorkflowStage, TaskCenter2WorkOrder } from '../model/taskCenter2Model';
import { selectCurrentPlanWorkOrders } from '../model/taskCenter2WorkspaceState';

import AgentSetup from './subcomponents/AgentSetup';
import ExecutionConsole, { ExecutionFocusBar } from './subcomponents/ExecutionConsole';
import ExecutionPermissionDock from './subcomponents/ExecutionPermissionDock';
import FollowUpComposer from './subcomponents/FollowUpComposer';
import NowPanel from './subcomponents/NowPanel';
import TaskCenter2QuickNav, { type TaskCenter2QuickNavItem } from './subcomponents/TaskCenter2QuickNav';
import WorkflowTimeline from './subcomponents/WorkflowTimeline';

type TaskCenter2Props = {
  project: Project;
  onFileOpen?: (filePath: string) => void;
};
type ViewMode = 'current' | 'history';
type ComposerPurpose = 'new-task' | 'replan';

const STEPS: Array<{ id: TaskCenter2WorkflowStage; label: string; short: string }> = [
  { id: 'DESCRIBE', label: '描述目标', short: '说清要完成什么' },
  { id: 'PLAN', label: '确认步骤', short: '先看方案再执行' },
  { id: 'EXECUTE', label: 'Agent 执行', short: '过程可见、危险操作会拦截' },
  { id: 'VERIFY', label: '结果验收', short: '有证据才算完成' },
];

const STAGE_INDEX: Record<TaskCenter2WorkflowStage, number> = {
  DESCRIBE: 0,
  PLAN: 1,
  EXECUTE: 2,
  VERIFY: 3,
};

function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

const RESOLUTION_LABELS: Record<string, string> = {
  OPEN: '待执行',
  IN_PROGRESS: '执行中',
  WAITING_ACCEPTANCE: '等你验收',
  NEEDS_FOLLOW_UP: '需要跟进',
  RESOLVED: '已解决',
  CLOSED: '已关闭',
};

function planStatus(plan: TaskCenter2Plan, workOrders: TaskCenter2WorkOrder[]) {
  const current = selectCurrentPlanWorkOrders(plan, workOrders);
  if (current.some((workOrder) => ['CLAIMED', 'DISPATCHING', 'DISPATCHED', 'RUNNING', 'WAITING_APPROVAL', 'AWAITING_VERIFICATION'].includes(workOrder.status))) {
    return { label: '进行中', className: 'bg-primary/10 text-primary' };
  }
  if (current.some((workOrder) => ['REJECTED', 'FAILED', 'LOST', 'ABORTED'].includes(workOrder.status))) {
    return { label: '需要调整', className: 'bg-destructive/10 text-destructive' };
  }
  if (plan.nodes.length > 0 && plan.nodes.every((node) => current.some((workOrder) => workOrder.nodeKey === node.nodeKey && workOrder.status === 'VERIFIED'))) {
    return { label: '已完成', className: 'bg-emerald-500/10 text-emerald-500' };
  }
  return { label: current.length > 0 ? '待继续' : '尚未开始', className: 'bg-muted text-muted-foreground' };
}

function ProgressRail({ stage }: { stage: TaskCenter2WorkflowStage }) {
  const activeIndex = STAGE_INDEX[stage];
  return (
    <div className="grid grid-cols-4 overflow-hidden rounded-2xl border border-border/70 bg-card/75 shadow-sm">
      {STEPS.map((step, index) => {
        const complete = index < activeIndex;
        const active = index === activeIndex;
        return (
          <div key={step.id} className={cn('relative min-w-0 px-3 py-3 sm:px-4', active && 'bg-primary/[0.07]')}>
            {index < STEPS.length - 1 && <ChevronRight className="absolute -right-2.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-border" />}
            <div className="flex items-center gap-2">
              <span className={cn(
                'flex h-6 w-6 flex-none items-center justify-center rounded-full border text-[10px] font-semibold',
                complete && 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                active && 'border-primary bg-primary text-primary-foreground',
                !complete && !active && 'border-border bg-background text-muted-foreground',
              )}>
                {complete ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <div className="min-w-0">
                <div className={cn('truncate text-xs font-semibold sm:text-sm', active ? 'text-foreground' : 'text-muted-foreground')}>{step.label}</div>
                <div className="hidden truncate text-[10px] text-muted-foreground xl:block">{step.short}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function TaskCenter2({ project, onFileOpen }: TaskCenter2Props) {
  const workspace = useTaskCenter2Workspace(project.projectId);
  const [viewMode, setViewMode] = useState<ViewMode>('current');
  const [objective, setObjective] = useState('');
  const [composing, setComposing] = useState(false);
  const [composerPurpose, setComposerPurpose] = useState<ComposerPurpose>('new-task');
  const [composerAttempted, setComposerAttempted] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [executionOpenRequest, setExecutionOpenRequest] = useState(0);
  const [actionAttention, setActionAttention] = useState(false);
  const [agentAttention, setAgentAttention] = useState(false);
  const [fullSettingsOpen, setFullSettingsOpen] = useState(false);
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const objectiveRef = useRef<HTMLTextAreaElement>(null);
  const attentionTimerRef = useRef<number | null>(null);
  const loadHistory = workspace.loadHistory;
  const planWorkOrders = useMemo(
    () => selectCurrentPlanWorkOrders(workspace.activePlan, workspace.workOrders),
    [workspace.activePlan, workspace.workOrders],
  );
  const executionLive = Boolean(workspace.activeWorkOrder && [
    'CLAIMED', 'DISPATCHING', 'DISPATCHED', 'RUNNING', 'WAITING_APPROVAL', 'AWAITING_VERIFICATION',
  ].includes(workspace.activeWorkOrder.status));
  const executionDetail = useTaskCenter2ExecutionDetail(
    project.projectId,
    workspace.activeWorkOrder?.taskId ?? null,
    executionLive,
  );
  const currentAttempt = executionDetail.detail?.attempts.find((attempt) => (
    attempt.attemptId === executionDetail.detail?.task.attemptId
  )) ?? executionDetail.detail?.attempts[0] ?? null;
  const hasExecutionResults = Boolean(
    currentAttempt?.errorMessage
    || executionDetail.detail?.artifacts.some((artifact) => (
      !currentAttempt || artifact.attemptId === currentAttempt.attemptId
    )),
  );

  useEffect(() => {
    if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
    setObjective('');
    setComposing(false);
    setComposerPurpose('new-task');
    setComposerAttempted(false);
    setFollowUpOpen(false);
    setActionAttention(false);
    setAgentAttention(false);
    setFullSettingsOpen(false);
    setViewMode('current');
    return () => {
      if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
    };
  }, [project.projectId]);

  useEffect(() => {
    if (viewMode === 'history') void loadHistory();
  }, [viewMode, loadHistory]);

  const startComposing = (purpose: ComposerPurpose, initialObjective?: string) => {
    setViewMode('current');
    setFollowUpOpen(false);
    setComposerPurpose(purpose);
    setObjective(initialObjective ?? '');
    setComposerAttempted(false);
    setComposing(true);
    window.setTimeout(() => objectiveRef.current?.focus(), 0);
  };

  const changeComposerPurpose = (purpose: ComposerPurpose) => {
    if (purpose === composerPurpose) return;
    setComposerPurpose(purpose);
    setComposerAttempted(false);
    if (purpose === 'new-task' && objective.trim() === workspace.activePlan?.objective.trim()) {
      setObjective('');
    } else if (purpose === 'replan' && !objective.trim()) {
      setObjective(workspace.activePlan?.objective ?? '');
    }
    window.setTimeout(() => objectiveRef.current?.focus(), 0);
  };

  const submitObjective = async () => {
    const nextObjective = objective.trim();
    setComposerAttempted(true);
    if (taskObjectiveProblem(nextObjective)) return;
    const created = await workspace.createProposal(
      nextObjective,
      composerPurpose === 'new-task' ? 'NEW_TASK' : 'REPLAN',
    );
    if (created) {
      setObjective('');
      setComposing(false);
      setComposerPurpose('new-task');
      setComposerAttempted(false);
    }
  };

  const dashboard = workspace.snapshot.dashboard;
  const showComposer = composing
    || (!workspace.pendingProposal && !workspace.activePlan);
  const objectiveProblem = taskObjectiveProblem(objective);

  const requestFollowUp = () => {
    if (!workspace.taskToFollowUp) return;
    setViewMode('current');
    setComposing(false);
    setFollowUpOpen(true);
  };

  const focusAgentSetup = () => {
    setViewMode('current');
    setActionAttention(false);
    setAgentAttention(false);
    setFullSettingsOpen(true);
    window.setTimeout(() => {
      const target = document.getElementById('task-center-2-agent-setup');
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setAgentAttention(true);
      const preferredAgent = workspace.preferences.executor === 'opencode' && workspace.missingCapabilities.length > 0
        ? 'claude'
        : workspace.preferences.executor;
      const agentButton = target.querySelector<HTMLButtonElement>(`[data-agent-id="${preferredAgent}"]`);
      if (agentButton) agentButton.focus({ preventScroll: true });
      else target.focus({ preventScroll: true });
      if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
      attentionTimerRef.current = window.setTimeout(() => setAgentAttention(false), 1_600);
    }, 0);
  };

  const applyRecommendedAccess = () => {
    workspace.setPreferences({ accessMode: workspace.recommendedAccessMode });
    setAgentAttention(false);
    window.setTimeout(() => {
      setAgentAttention(true);
      if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
      attentionTimerRef.current = window.setTimeout(() => setAgentAttention(false), 1_200);
    }, 0);
  };

  const startNewTask = () => {
    setViewMode('current');
    if (workspace.canCreateNewTask) {
      startComposing('new-task');
      return;
    }
    setActionAttention(false);
    setAgentAttention(false);
    window.setTimeout(() => {
      const target = document.getElementById('task-center-2-next-action');
      if (!target) return;
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setActionAttention(true);
      const primaryAction = target.querySelector<HTMLButtonElement>('[data-current-action-primary="true"]:not([disabled])');
      if (primaryAction) primaryAction.focus({ preventScroll: true });
      else target.focus({ preventScroll: true });
      if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
      attentionTimerRef.current = window.setTimeout(() => setActionAttention(false), 1_600);
    }, 0);
  };

  const startCurrentReplan = () => {
    startComposing('replan', workspace.activePlan?.objective);
  };

  const quickNavigationItems = useMemo<TaskCenter2QuickNavItem[]>(() => {
    const items: TaskCenter2QuickNavItem[] = [
      { id: 'task-center-2-overview', label: '任务概览', shortLabel: '概览', icon: Sparkles },
      { id: 'task-center-2-next-action', label: '下一步', shortLabel: '下一步', icon: Target },
    ];
    if (workspace.activePlan && !showComposer) {
      items.push({ id: 'task-center-2-permission', label: '授权方式', shortLabel: '授权', icon: ShieldCheck });
    }
    items.push({ id: 'task-center-2-agent-setup', label: 'Agent 设置', shortLabel: 'Agent', icon: Bot });
    if (workspace.activeWorkOrder && !showComposer) {
      items.push({ id: 'task-center-2-execution-console', label: '执行过程', shortLabel: '过程', icon: TerminalSquare });
      if (hasExecutionResults) {
        items.push({ id: 'task-center-2-results', label: '产物与结果', shortLabel: '产物', icon: Boxes });
      }
    }
    if (workspace.activePlan && !showComposer) {
      items.push({ id: 'task-center-2-workflow', label: '执行路线', shortLabel: '路线', icon: ListChecks });
    }
    if (workspace.reportToVerify) {
      items.push({ id: 'task-center-2-evidence', label: '验收证据', shortLabel: '证据', icon: FileCheck2 });
    }
    return items;
  }, [hasExecutionResults, showComposer, workspace.activePlan, workspace.activeWorkOrder, workspace.reportToVerify]);

  const navigateToSection = (id: string) => {
    setViewMode('current');
    if (id === 'task-center-2-agent-setup' && !document.getElementById(id)) {
      focusAgentSetup();
      return;
    }
    if (id === 'task-center-2-results' && !document.getElementById(id)) {
      setExecutionOpenRequest((value) => value + 1);
    }
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, id === 'task-center-2-results' ? 80 : 0);
  };

  return (
    <div ref={scrollRootRef} className="task-center-surface task-center-2-surface h-full overflow-y-auto bg-background">
      <div className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" />任务中心 2
              </span>
              <span className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
                dashboard?.dependencies.controlPlane.status === 'up'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
              )}>
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {dashboard?.dependencies.controlPlane.status === 'up' ? '执行服务正常' : '执行服务待检查'}
              </span>
            </div>
            <h1 className="mt-3 truncate text-2xl font-semibold tracking-tight text-foreground">把任务做完，而不是只执行一次</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
              {project.displayName} · 项目可持续创建任务；没解决就继续跟进，每一轮执行都保留。
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                className="rounded-xl"
                onClick={startNewTask}
                aria-disabled={!workspace.canCreateNewTask}
                variant={workspace.canCreateNewTask ? 'default' : 'outline'}
                title={workspace.newTaskBlocker ?? '创建一个不继承当前方案的独立任务'}
              >
                <Plus className="h-4 w-4" />新建独立任务
              </Button>
              {workspace.failedWorkOrder && workspace.activePlan && (
                <Button type="button" variant="outline" className="rounded-xl" onClick={startCurrentReplan}>
                  <RotateCcw className="h-4 w-4" />调整当前任务
                </Button>
              )}
              <div className="flex rounded-xl border border-border/70 bg-card/70 p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode('current')}
                className={cn('rounded-lg px-3 py-1.5 text-xs font-medium transition', viewMode === 'current' ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:text-foreground')}
              >
                <Activity className="mr-1.5 inline h-3.5 w-3.5" />当前任务
              </button>
              <button
                type="button"
                onClick={() => setViewMode('history')}
                className={cn('rounded-lg px-3 py-1.5 text-xs font-medium transition', viewMode === 'history' ? 'bg-foreground text-background shadow-sm' : 'text-muted-foreground hover:text-foreground')}
              >
                <History className="mr-1.5 inline h-3.5 w-3.5" />全部任务 {workspace.plans.length}
              </button>
              </div>
            </div>
            {!workspace.canCreateNewTask && workspace.newTaskBlocker && (
              <p className="max-w-md text-right text-[11px] text-muted-foreground">新建任务暂不可用：{workspace.newTaskBlocker}</p>
            )}
          </div>
        </header>

        {workspace.error && (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.06] px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 flex-none" />
            <div className="min-w-0 flex-1">{workspace.error}</div>
            <button type="button" onClick={workspace.clearError} className="text-xs font-medium opacity-70 hover:opacity-100">关闭</button>
          </div>
        )}

        {viewMode === 'history' ? (
          <section className="rounded-2xl border border-border/70 bg-card/75 p-5 shadow-sm sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-foreground">这个项目的全部任务</h2>
                <p className="mt-1 text-sm text-muted-foreground">每个独立目标是一项任务；调整只产生该任务的新版本，不会覆盖其他任务。</p>
              </div>
              <Button type="button" className="rounded-xl" onClick={startNewTask} aria-disabled={!workspace.canCreateNewTask} variant={workspace.canCreateNewTask ? 'default' : 'outline'} title={workspace.newTaskBlocker ?? '创建一个不继承当前方案的独立任务'}>
                <Plus className="h-4 w-4" />新建独立任务
              </Button>
            </div>
            <div className="mt-5 grid gap-3">
              {workspace.plans.map((plan) => {
                const status = planStatus(plan, workspace.workOrders);
                const currentOrders = selectCurrentPlanWorkOrders(plan, workspace.workOrders);
                const completed = currentOrders.filter((workOrder) => workOrder.status === 'VERIFIED').length;
                return (
                  <button
                    key={plan.planId}
                    type="button"
                    onClick={() => {
                      workspace.selectPlan(plan.planId);
                      setComposing(false);
                      setViewMode('current');
                    }}
                    className="flex w-full flex-wrap items-center gap-4 rounded-xl border border-border/65 bg-background/45 p-4 text-left transition hover:border-primary/35 hover:bg-primary/[0.035]"
                  >
                    <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Target className="h-4 w-4" />
                    </span>
                    <span className="min-w-[240px] flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">{plan.name}</span>
                        <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', status.className)}>{status.label}</span>
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-muted-foreground">{plan.objective}</span>
                    </span>
                    <span className="text-right text-[11px] leading-5 text-muted-foreground">
                      <span className="block font-medium text-foreground">完成 {completed}/{plan.nodes.length}</span>
                      <span className="block">方案版本 v{plan.versionNumber}</span>
                      <span className="block">{formatTime(plan.publishedAt)}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 flex-none text-muted-foreground" />
                  </button>
                );
              })}
              {workspace.plans.length === 0 && (
                <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">还没有独立任务，点击右上角开始创建。</div>
              )}
            </div>

            {workspace.historyTasks.length > 0 && (
              <details className="mt-5 border-t border-border/60 pt-4">
                <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
                  查看底层执行记录（{workspace.historyTasks.length} 条）
                </summary>
                <div className="mt-3 divide-y divide-border/60">
                  {workspace.historyTasks.map((task) => (
                    <div key={task.taskId} className="flex flex-wrap items-center gap-3 py-3">
                      <Circle className="h-3.5 w-3.5 text-muted-foreground" />
                      <div className="min-w-[220px] flex-1">
                        <div className="truncate text-sm font-medium text-foreground">{task.title}</div>
                        <div className="mt-0.5 truncate text-xs text-muted-foreground">{task.objective}</div>
                      </div>
                      <div className="text-right text-[11px] text-muted-foreground">
                        <div>{RESOLUTION_LABELS[task.resolutionStatus] ?? task.resolutionStatus.replace(/_/g, ' ')}</div>
                        <div>第 {task.attemptNumber ?? 1} 轮 · {formatTime(task.completedAt ?? task.createdAt)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            )}
            {workspace.historyLoading && (
              <div className="mt-5 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <LoaderCircle className="h-3.5 w-3.5 animate-spin" />正在读取执行记录…
              </div>
            )}
          </section>
        ) : (
          <>
            <TaskCenter2QuickNav
              items={quickNavigationItems}
              scrollRoot={scrollRootRef}
              variant="horizontal"
              onNavigate={navigateToSection}
            />
            <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1fr)_156px]">
              <div className="min-w-0">
                <div id="task-center-2-overview" className="scroll-mt-24">
                  <ProgressRail stage={workspace.stage} />
                </div>

                {workspace.loading && !dashboard ? (
              <div className="flex min-h-[360px] items-center justify-center text-sm text-muted-foreground">
                <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />正在读取项目执行状态…
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                {workspace.activeWorkOrder && !showComposer && (
                  <ExecutionFocusBar
                    workOrder={workspace.activeWorkOrder}
                    state={executionDetail}
                    live={executionLive}
                    onOpen={() => {
                      setExecutionOpenRequest((value) => value + 1);
                      window.setTimeout(() => document.getElementById('task-center-2-execution-console')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
                    }}
                  />
                )}

                <NowPanel
                  workspace={workspace}
                  onCompose={startComposing}
                  onRequestFollowUp={requestFollowUp}
                  onConfigureAgent={focusAgentSetup}
                  onUseRecommendedAccess={applyRecommendedAccess}
                  attention={actionAttention}
                />

                {workspace.activePlan && !showComposer && (
                  <ExecutionPermissionDock
                    preferences={workspace.preferences}
                    projectPolicyMode={workspace.snapshot.dashboard?.approvalPolicy?.mode ?? null}
                    activeAttemptMode={currentAttempt?.approvalMode ?? null}
                    activeAttemptNumber={currentAttempt?.attemptNumber ?? null}
                    running={executionLive}
                    saving={workspace.approvalModeSync === 'saving'}
                    saveError={workspace.approvalModeError}
                    onRetrySave={workspace.retryApprovalMode}
                    onChange={workspace.setPreferences}
                    onOpenFullSettings={focusAgentSetup}
                  />
                )}

                {followUpOpen && workspace.taskToFollowUp && (
                  <FollowUpComposer
                    task={workspace.taskToFollowUp}
                    busy={workspace.busyAction === 'follow-up'}
                    onCancel={() => setFollowUpOpen(false)}
                    onSubmit={async (feedback, requestedAcceptance) => {
                      const created = await workspace.followUp(feedback, requestedAcceptance);
                      if (created) setFollowUpOpen(false);
                      return created;
                    }}
                  />
                )}

                <main className="min-w-0 space-y-5">
                  {showComposer && (
                    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(520px,0.95fr)]">
                      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/80 shadow-sm">
                        <div className="border-b border-border/60 bg-gradient-to-r from-primary/[0.08] to-transparent p-5 sm:p-6">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-primary">
                              <Target className="h-4 w-4" />任务目标
                            </div>
                            {composing && (
                              <button type="button" onClick={() => setComposing(false)} className="text-xs text-muted-foreground hover:text-foreground">取消</button>
                            )}
                          </div>
                          {workspace.activePlan && (
                            <div className="mt-4 grid grid-cols-2 rounded-xl border border-border/70 bg-background/55 p-1">
                              <button
                                type="button"
                                onClick={() => changeComposerPurpose('new-task')}
                                className={cn('rounded-lg px-3 py-2 text-left transition', composerPurpose === 'new-task' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                              >
                                <span className="block text-xs font-semibold">新建独立任务</span>
                                <span className="mt-0.5 block text-[10px] opacity-75">不继承当前失败方案</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => changeComposerPurpose('replan')}
                                className={cn('rounded-lg px-3 py-2 text-left transition', composerPurpose === 'replan' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                              >
                                <span className="block text-xs font-semibold">调整当前任务</span>
                                <span className="mt-0.5 block text-[10px] opacity-75">保留历史并生成新版本</span>
                              </button>
                            </div>
                          )}
                          <h2 className="mt-2 text-xl font-semibold text-foreground">
                            {composerPurpose === 'replan' ? '当前任务需要怎样调整？' : '新任务要完成什么？'}
                          </h2>
                          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                            {composerPurpose === 'replan'
                              ? `将更新“${workspace.activePlan?.name ?? '当前任务'}”的方案版本；旧执行记录不会丢失。`
                              : '这会创建一项新的独立任务，不会覆盖或续写当前任务。'}
                          </p>
                        </div>
                        <div className="p-5 sm:p-6">
                          <textarea
                            ref={objectiveRef}
                            value={objective}
                            onChange={(event) => {
                              setObjective(event.target.value);
                              if (composerAttempted) setComposerAttempted(false);
                            }}
                            onKeyDown={(event) => {
                              if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                                event.preventDefault();
                                void submitObjective();
                              }
                            }}
                            rows={7}
                            placeholder={composerPurpose === 'replan' ? '写清失败原因、需要改变的结果和新的完成标准…' : '例如：写一首诗；创建一个简单 HTML 页面；修复登录按钮无响应…'}
                            aria-describedby="task-center-2-objective-help"
                            className={cn(
                              'w-full resize-none rounded-xl border bg-background/80 px-4 py-3 text-sm leading-6 text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:ring-4',
                              (composerAttempted || objective.trim().length > 0) && objectiveProblem
                                ? 'border-destructive/60 focus:border-destructive focus:ring-destructive/10'
                                : 'border-input focus:border-primary/60 focus:ring-primary/10',
                            )}
                          />
                          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                            <span id="task-center-2-objective-help" className={cn('text-[11px]', (composerAttempted || objective.trim().length > 0) && objectiveProblem ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                              {(composerAttempted || objective.trim().length > 0) && objectiveProblem
                                ? objectiveProblem
                                : `支持简短目标 · 已输入 ${objective.trim().length} 个字符 · Ctrl / ⌘ + Enter`}
                            </span>
                            <Button
                              type="button"
                              disabled={Boolean(objectiveProblem) || Boolean(workspace.busyAction)}
                              onClick={() => { void submitObjective(); }}
                              className="rounded-xl px-5"
                            >
                              {workspace.busyAction === 'create-proposal' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                              {composerPurpose === 'replan' ? '生成调整方案' : '生成新任务方案'}
                              <ArrowRight className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </section>
                      <AgentSetup
                        catalogs={workspace.catalogs}
                        preferences={workspace.preferences}
                        onChange={workspace.setPreferences}
                        requiredCapabilities={[]}
                        requiresHumanApproval={false}
                        missingCapabilities={[]}
                        recommendedAccessMode={workspace.preferences.accessMode}
                        canDispatch={false}
                        compact
                        attention={agentAttention}
                      />
                    </div>
                  )}

                  {workspace.pendingProposal && (
                    <section className="rounded-2xl border border-primary/25 bg-card/80 p-5 shadow-sm sm:p-6">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-primary">
                            <FileCheck2 className="h-4 w-4" />
                            {workspace.pendingProposal.planId ? '当前任务的调整方案' : '新的独立任务方案'}
                          </div>
                          <h2 className="mt-2 text-xl font-semibold text-foreground">{workspace.pendingProposal.payload.name}</h2>
                          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted-foreground">{workspace.pendingProposal.payload.objective}</p>
                          <p className="mt-2 text-xs font-medium text-primary">
                            {workspace.pendingProposal.planId
                              ? '确认后只更新当前任务，旧版本和执行记录仍会保留。'
                              : '确认后会创建新的任务，不会并入或覆盖原来的任务。'}
                          </p>
                        </div>
                        <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary">
                          {workspace.pendingProposal.payload.nodes.length} 个步骤
                        </span>
                      </div>
                      <div className="mt-5 grid gap-3">
                        {workspace.pendingProposal.payload.nodes.map((node, index) => (
                          <div key={node.nodeKey} className="flex gap-3 rounded-xl border border-border/60 bg-background/45 p-4">
                            <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
                            <div className="min-w-0">
                              <h3 className="text-sm font-semibold text-foreground">{node.title}</h3>
                              <p className="mt-1 text-xs leading-5 text-muted-foreground">{node.objective}</p>
                              {node.acceptanceCriteria.length > 0 && (
                                <p className="mt-2 text-[11px] text-muted-foreground">完成标准：{node.acceptanceCriteria.join('；')}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {!showComposer && fullSettingsOpen && (
                    <AgentSetup
                      catalogs={workspace.catalogs}
                      preferences={workspace.preferences}
                      onChange={workspace.setPreferences}
                      requiredCapabilities={workspace.readyNode?.requiredCapabilities ?? []}
                      requiresHumanApproval={workspace.readyNode?.requiresHumanApproval ?? false}
                      missingCapabilities={workspace.missingCapabilities}
                      recommendedAccessMode={workspace.recommendedAccessMode}
                      canDispatch={workspace.canDispatch}
                      compact={!showComposer}
                      attention={agentAttention}
                      onClose={() => setFullSettingsOpen(false)}
                    />
                  )}

                  {workspace.activeWorkOrder && !showComposer && (
                    <ExecutionConsole
                      projectId={project.projectId}
                      workOrder={workspace.activeWorkOrder}
                      state={executionDetail}
                      live={executionLive}
                      onFileOpen={onFileOpen}
                      openRequestNonce={executionOpenRequest}
                      acceptanceCriteria={workspace.activePlan?.nodes.find((node) => node.nodeKey === workspace.activeWorkOrder?.nodeKey)?.acceptanceCriteria ?? []}
                    />
                  )}

                  {workspace.activePlan && !showComposer && (
                    <WorkflowTimeline
                      plan={workspace.activePlan}
                      workOrders={planWorkOrders}
                      readyNodeKey={workspace.readyNode?.nodeKey ?? null}
                    />
                  )}

                  {workspace.reportToVerify && (
                    <section id="task-center-2-evidence" className="scroll-mt-24 rounded-2xl border border-border/70 bg-card/75 p-5 shadow-sm sm:p-6">
                      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <FileCheck2 className="h-4 w-4 text-primary" />执行证据
                      </div>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">先看系统实际观察到的结果，再决定是否通过。</p>
                      {workspace.reportToVerify.report.systemEvidence.length === 0 ? (
                        <div className="mt-4 flex gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-4 text-sm leading-6 text-amber-500">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <div>
                            <div className="font-semibold">没有可核对的系统证据</div>
                            <p className="mt-1 text-xs opacity-90">Agent 的文字声明不能代替 Runtime 观察到的文件改动、Git 差异或测试报告。本步骤只能标记为不通过。</p>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {workspace.reportToVerify.report.systemEvidence.map((evidence) => (
                            <div key={evidence.artifactId} className="rounded-xl border border-border/60 bg-background/50 p-3">
                              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />{evidence.artifactType}
                              </div>
                              <p className="mt-1.5 line-clamp-4 whitespace-pre-wrap text-[11px] leading-5 text-muted-foreground">{evidence.content || '系统证据已记录'}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  )}
                </main>
              </div>
                )}
              </div>
              <TaskCenter2QuickNav
                items={quickNavigationItems}
                scrollRoot={scrollRootRef}
                variant="rail"
                onNavigate={navigateToSection}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
