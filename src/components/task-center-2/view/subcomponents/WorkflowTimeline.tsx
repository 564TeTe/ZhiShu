import { Check, Circle, Clock3, LoaderCircle, LockKeyhole, ShieldAlert, X } from 'lucide-react';

import { cn } from '../../../../lib/utils';
import type { TaskCenter2Plan, TaskCenter2WorkOrder } from '../../model/taskCenter2Model';

type WorkflowTimelineProps = {
  plan: TaskCenter2Plan;
  workOrders: TaskCenter2WorkOrder[];
  readyNodeKey: string | null;
};

const RUNNING = new Set(['CLAIMED', 'DISPATCHING', 'DISPATCHED', 'RUNNING']);
const FAILED = new Set(['FAILED', 'LOST', 'ABORTED', 'REJECTED']);

function nodeState(workOrder: TaskCenter2WorkOrder | undefined, ready: boolean) {
  if (!workOrder) return ready ? 'ready' : 'waiting';
  if (workOrder.status === 'VERIFIED') return 'done';
  if (workOrder.status === 'WAITING_APPROVAL') return 'approval';
  if (workOrder.status === 'AWAITING_VERIFICATION') return 'verify';
  if (RUNNING.has(workOrder.status)) return 'running';
  if (FAILED.has(workOrder.status)) return 'failed';
  return 'waiting';
}

const STATE_COPY = {
  done: '已完成',
  running: 'Agent 正在执行',
  approval: '等待你的授权',
  verify: '等待核对结果',
  failed: '执行未通过',
  ready: '可以开始',
  waiting: '等待前一步完成',
} as const;

export default function WorkflowTimeline({ plan, workOrders, readyNodeKey }: WorkflowTimelineProps) {
  return (
    <section id="task-center-2-workflow" className="scroll-mt-24 rounded-2xl border border-border/70 bg-card/70 p-5 shadow-sm sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-primary">执行路线</p>
          <h3 className="mt-1 text-lg font-semibold text-foreground">{plan.name}</h3>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{plan.objective}</p>
        </div>
        <span className="rounded-full border border-border/70 bg-background/70 px-3 py-1 text-xs text-muted-foreground">
          {plan.nodes.length} 个步骤
        </span>
      </div>

      <div>
        {plan.nodes.map((node, index) => {
          const workOrder = workOrders.find((candidate) => candidate.nodeKey === node.nodeKey);
          const state = nodeState(workOrder, node.nodeKey === readyNodeKey);
          const active = ['running', 'approval', 'verify', 'ready'].includes(state);
          const Icon = state === 'done'
            ? Check
            : state === 'running'
              ? LoaderCircle
              : state === 'approval'
                ? ShieldAlert
                : state === 'failed'
                  ? X
                  : state === 'verify'
                    ? Clock3
                    : Circle;
          return (
            <div key={node.nodeKey} className="relative flex gap-4 pb-5 last:pb-0">
              {index < plan.nodes.length - 1 && (
                <div className={cn(
                  'absolute bottom-0 left-[15px] top-8 w-px',
                  state === 'done' ? 'bg-emerald-500/50' : 'bg-border',
                )} />
              )}
              <div className={cn(
                'relative z-10 flex h-8 w-8 flex-none items-center justify-center rounded-full border',
                state === 'done' && 'border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                state === 'failed' && 'border-destructive/40 bg-destructive/10 text-destructive',
                active && state !== 'done' && 'border-primary/50 bg-primary/10 text-primary',
                !active && state !== 'done' && state !== 'failed' && 'border-border bg-background text-muted-foreground',
              )}>
                <Icon className={cn('h-4 w-4', state === 'running' && 'animate-spin')} />
              </div>
              <div className={cn(
                'min-w-0 flex-1 rounded-xl border px-4 py-3',
                active ? 'border-primary/30 bg-primary/[0.035]' : 'border-border/60 bg-background/35',
              )}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-medium text-muted-foreground">步骤 {index + 1}</span>
                      <span className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-medium',
                        state === 'done' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-muted text-muted-foreground',
                      )}>{STATE_COPY[state]}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-foreground">{node.title}</h4>
                  </div>
                  {state === 'approval' ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/15 px-2 py-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      <ShieldAlert className="h-3 w-3" />现在需要授权
                    </span>
                  ) : node.requiresHumanApproval ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/70 px-2 py-1 text-[10px] text-muted-foreground">
                      <LockKeyhole className="h-3 w-3" />运行时可能询问
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{node.objective}</p>
                {state === 'ready' && node.requiresHumanApproval && (
                  <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
                    现在无需确认。启动后只有真正触发敏感操作时，顶部才会出现允许或拒绝。
                  </p>
                )}
                {active && node.acceptanceCriteria.length > 0 && (
                  <div className="mt-3 border-t border-border/50 pt-2.5">
                    <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">完成标准</div>
                    {node.acceptanceCriteria.slice(0, 3).map((criterion) => (
                      <div key={criterion} className="flex gap-2 py-0.5 text-[11px] leading-4 text-muted-foreground">
                        <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-primary/70" />
                        {criterion}
                      </div>
                    ))}
                    {node.acceptanceCriteria.length > 3 && (
                      <details className="mt-1.5">
                        <summary className="cursor-pointer text-[10px] font-medium text-primary hover:underline">
                          查看其余 {node.acceptanceCriteria.length - 3} 条标准
                        </summary>
                        <div className="mt-1">
                          {node.acceptanceCriteria.slice(3).map((criterion) => (
                            <div key={criterion} className="flex gap-2 py-0.5 text-[11px] leading-4 text-muted-foreground">
                              <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-primary/70" />
                              {criterion}
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
