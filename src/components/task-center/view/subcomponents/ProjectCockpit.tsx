import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDot,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';

import { Button } from '../../../../shared/view/ui';
import type {
  TaskCenterDashboard,
} from '../../model/taskCenterModel';

type CockpitSection = 'cockpit' | 'tasks' | 'plan' | 'knowledge' | 'advanced';

type ProjectCockpitProps = {
  dashboard: TaskCenterDashboard;
  hasPendingPlanProposal: boolean;
  requestError: string | null;
  isRefreshing: boolean;
  isStale: boolean;
  onRefresh(): void;
  onNavigate(section: CockpitSection): void;
};

export function ProjectCockpit({
  dashboard,
  hasPendingPlanProposal,
  requestError,
  isRefreshing,
  isStale,
  onRefresh,
  onNavigate,
}: ProjectCockpitProps) {
  const { summary, dependencies, project, approvals } = dashboard;
  const failedCount = summary.failedTasks + summary.lostTasks + summary.abortedTasks;
  const waitingApprovalCount = Math.max(summary.waitingApproval, approvals.length);
  const needsAttention = waitingApprovalCount + summary.awaitingAcceptance + failedCount;
  const completed = summary.succeededTasks;
  const completion = summary.totalTasks > 0
    ? Math.min(100, Math.round((completed / summary.totalTasks) * 100))
    : 0;
  const systemHealthy = dependencies.controlPlane.status === 'up'
    && dependencies.runtimeDelivery.status === 'up';

  const projectStatus = hasPendingPlanProposal
    ? '目标已经整理成执行步骤，正等待你确认。'
    : summary.totalTasks === 0
    ? '项目已经准备好，可以从第一个任务开始。'
    : failedCount > 0
      ? `已有 ${completed} 个任务完成，${failedCount} 个任务需要处理异常。`
      : summary.activeTasks > 0 || waitingApprovalCount > 0
        ? `已有 ${completed} 个任务完成，当前工作正在继续推进。`
        : summary.awaitingAcceptance > 0
          ? `执行已经完成，${summary.awaitingAcceptance} 个结果正等待你验收。`
          : `当前 ${summary.totalTasks} 个任务均已处理，项目可以继续安排下一项工作。`;

  const nextAction = waitingApprovalCount > 0
    ? {
        eyebrow: '需要你处理',
        title: `${waitingApprovalCount} 项风险操作等待确认`,
        detail: '检查 Agent 准备执行的命令或修改，确认安全后任务才会继续。',
        label: '确认风险操作',
        section: 'tasks' as const,
      }
    : summary.awaitingAcceptance > 0
      ? {
          eyebrow: '等待你的验收',
          title: `${summary.awaitingAcceptance} 个任务已经完成执行`,
          detail: '查看改动、测试结果和执行说明，然后确认通过或要求继续修改。',
          label: '查看并验收',
          section: 'tasks' as const,
        }
      : summary.activeTasks > 0
        ? {
            eyebrow: 'Agent 正在工作',
            title: `${summary.activeTasks} 个任务正在执行`,
            detail: '可以查看实时状态和过程记录，不需要重复创建任务。',
            label: '查看执行进度',
            section: 'tasks' as const,
          }
        : hasPendingPlanProposal
          ? {
              eyebrow: '需要你处理',
              title: '检查并确认执行步骤',
              detail: '知枢已根据你的目标整理好步骤。确认后才会创建正式任务。',
              label: '确认执行步骤',
              section: 'plan' as const,
            }
          : {
            eyebrow: summary.totalTasks === 0 ? '从这里开始' : '可以继续推进',
            title: summary.totalTasks === 0 ? '告诉知枢你想完成什么' : '创建下一个任务',
            detail: '描述目标后，知枢会先整理执行步骤；只有你确认后才会开始执行。',
            label: summary.totalTasks === 0 ? '新建第一个任务' : '新建任务',
            section: 'plan' as const,
          };

  const currentStep = hasPendingPlanProposal
    ? 1
    : summary.totalTasks === 0
    ? 0
    : waitingApprovalCount > 0 || summary.activeTasks > 0
        ? 2
        : summary.awaitingAcceptance > 0 || failedCount > 0
          ? 3
          : completed >= summary.totalTasks
            ? 4
            : 1;

  return (
    <section className="border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b border-border/60 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="min-w-0">
          <div className="text-xs font-medium text-muted-foreground">任务中心</div>
          <h1 className="mt-1 truncate text-xl font-semibold text-foreground">{project.displayName}</h1>
        </div>
        <div className="flex items-center gap-2">
          {dashboard.availability === 'partial' && (
            <span className="border border-amber-500/30 px-2.5 py-1 text-xs font-medium text-amber-600">部分数据可用</span>
          )}
          <span className={`inline-flex items-center gap-1.5 border px-2.5 py-1 text-xs font-medium ${systemHealthy
            ? 'border-emerald-500/25 text-emerald-600'
            : 'border-amber-500/30 text-amber-600'}`}>
            <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
            {systemHealthy ? '运行正常' : '部分服务异常'}
          </span>
          <Button variant="ghost" size="icon" onClick={onRefresh} disabled={isRefreshing} title="刷新" aria-label="刷新任务中心">
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="divide-y divide-border/60">
        <div className="px-5 py-6 sm:px-7">
          <p className="text-xs font-semibold text-muted-foreground">1. 项目现在怎么样？</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-foreground">{projectStatus}</h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {summary.totalTasks === 0
                  ? '还没有执行记录。'
                  : `已完成 ${completed} / ${summary.totalTasks}。${summary.activeTasks > 0 ? ` ${summary.activeTasks} 个正在执行。` : ''}`}
              </p>
            </div>
            {summary.totalTasks > 0 && (
              <span className="shrink-0 text-lg font-semibold tabular-nums text-primary">{completion}%</span>
            )}
          </div>
          {(isStale || requestError) && (
            <p className="mt-3 text-xs text-amber-600">{requestError ?? '数据可能不是最新状态，请刷新后再操作。'}</p>
          )}
        </div>

        <div className="px-5 py-6 sm:px-7">
          <p className="text-xs font-semibold text-muted-foreground">2. 当前进行到哪一步？</p>
          <div className="mt-4 grid gap-2 sm:grid-cols-4">
            <FlowStep number="1" label="描述目标" detail="说清楚要完成什么" state={stepState(0, currentStep)} onClick={() => onNavigate('plan')} />
            <FlowStep number="2" label="确认执行步骤" detail="检查知枢整理的方案" state={stepState(1, currentStep)} onClick={() => onNavigate('plan')} />
            <FlowStep
              number="3"
              label="Agent 执行"
              detail={waitingApprovalCount > 0 ? `${waitingApprovalCount} 项风险操作待确认` : `${summary.activeTasks} 个正在执行`}
              state={stepState(2, currentStep)}
              onClick={() => onNavigate('tasks')}
            />
            <FlowStep number="4" label="结果验收" detail={`${summary.awaitingAcceptance} 个等待验收`} state={stepState(3, currentStep)} onClick={() => onNavigate('tasks')} />
          </div>
        </div>

        <div className="px-5 py-6 sm:px-7">
          <p className="text-xs font-semibold text-muted-foreground">3. 接下来需要我做什么？</p>
          <div className="mt-3 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-primary">{nextAction.eyebrow}</p>
              <h2 className="mt-1 text-xl font-semibold text-foreground">{nextAction.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{nextAction.detail}</p>
            </div>
            <Button className="shrink-0" onClick={() => onNavigate(nextAction.section)}>
              {nextAction.label}<ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {needsAttention > 1 && (
            <div className="mt-5 divide-y border-y border-border/60">
              {waitingApprovalCount > 0 && (
                <AttentionRow icon={ShieldAlert} title={`${waitingApprovalCount} 项风险操作等待确认`} onClick={() => onNavigate('tasks')} />
              )}
              {summary.awaitingAcceptance > 0 && (
                <AttentionRow icon={CheckCircle2} title={`${summary.awaitingAcceptance} 个结果等待验收`} onClick={() => onNavigate('tasks')} />
              )}
              {failedCount > 0 && (
                <AttentionRow icon={AlertTriangle} title={`${failedCount} 个任务执行异常`} onClick={() => onNavigate('tasks')} danger />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function stepState(index: number, current: number): 'done' | 'active' | 'upcoming' {
  if (index < current) return 'done';
  if (index === current) return 'active';
  return 'upcoming';
}

function FlowStep({ number, label, detail, state, onClick }: { number: string; label: string; detail: string; state: 'done' | 'active' | 'upcoming'; onClick(): void }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-20 items-start gap-3 border p-3 text-left transition-colors hover:border-primary/40 ${state === 'active' ? 'border-primary/50 bg-primary/5' : 'border-border/60'}`}>
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center text-xs font-semibold ${state === 'done' ? 'bg-emerald-500 text-white' : state === 'active' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
        {state === 'done' ? <CheckCircle2 className="h-4 w-4" /> : number}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        <span className="mt-1 block text-xs leading-4 text-muted-foreground">{detail}</span>
      </span>
    </button>
  );
}

function AttentionRow({ icon: Icon, title, danger = false, onClick }: { icon: typeof ShieldAlert; title: string; danger?: boolean; onClick(): void }) {
  return (
    <button type="button" className="flex w-full items-center gap-3 py-4 text-left hover:bg-muted/20" onClick={onClick}>
      <Icon className={`h-4 w-4 shrink-0 ${danger ? 'text-red-500' : 'text-amber-500'}`} aria-hidden="true" />
      <span className="text-sm font-medium">{title}</span>
      <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}
