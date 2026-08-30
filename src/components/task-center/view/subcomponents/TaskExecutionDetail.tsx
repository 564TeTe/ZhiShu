import { Activity, AlertTriangle, CheckCircle2, ChevronDown, FileCode2, FlaskConical, Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../../../shared/view/ui';
import { extractStateCandidates, fetchWorkOrders, verifyWorkOrder } from '../../api/taskCenterApi';
import type { TaskCenterDetailArtifact, TaskCenterTaskDetail, WorkOrderView } from '../../model/taskCenterModel';
import { artifactTypeLabel, executionStatusLabel, resolutionStatusLabel } from '../taskCenterLabels';

import { AttemptHistory } from './AttemptHistory';
import { EvidenceList } from './EvidenceList';
import { TaskExecutionActions } from './TaskExecutionActions';
import { WorkOrderHistory } from './WorkOrderHistory';

const TERMINAL_STATUSES = new Set(['SUCCEEDED', 'FAILED', 'LOST', 'ABORTED']);

type TaskExecutionDetailProps = {
  detail: TaskCenterTaskDetail | null;
  error: string | null;
  isLoading: boolean;
  isRefreshing: boolean;
  activeCommand: string | null;
  onRefresh(): void;
  onCancel(): Promise<void>;
  onRetry(): Promise<void>;
  onFollowUp(parentAttemptId: string, feedback: string, requestedAcceptance: string): Promise<void>;
  onAccept(attemptId: string, decision: 'RESOLVED' | 'NEEDS_FOLLOW_UP' | 'CLOSED', reason: string): Promise<void>;
  onArchive(reason: string): Promise<void>;
  onApprovalDecision(approvalId: string, decision: 'APPROVED' | 'DENIED'): Promise<void>;
};

export function TaskExecutionDetail({
  detail,
  error,
  isLoading,
  isRefreshing,
  activeCommand,
  onRefresh,
  onCancel,
  onRetry,
  onFollowUp,
  onAccept,
  onArchive,
  onApprovalDecision,
}: TaskExecutionDetailProps) {
  const projectId = detail?.project.projectId ?? null;
  const taskId = detail?.task.taskId ?? null;
  const [workOrders, setWorkOrders] = useState<WorkOrderView[]>([]);
  const [workOrderError, setWorkOrderError] = useState<string | null>(null);
  const [workOrderWorking, setWorkOrderWorking] = useState(false);

  const loadWorkOrders = useCallback(async () => {
    if (!projectId || !taskId) {
      setWorkOrders([]);
      return;
    }
    try {
      const values = await fetchWorkOrders(projectId);
      setWorkOrders(values.filter((workOrder) => workOrder.taskId === taskId));
      setWorkOrderError(null);
    } catch (reason) {
      setWorkOrderError(reason instanceof Error ? reason.message : String(reason));
    }
  }, [projectId, taskId]);

  useEffect(() => {
    void loadWorkOrders();
  }, [detail?.fetchedAt, loadWorkOrders]);

  const actOnWorkOrder = useCallback(async (action: () => Promise<unknown>) => {
    setWorkOrderWorking(true);
    setWorkOrderError(null);
    try {
      await action();
      await loadWorkOrders();
      onRefresh();
    } catch (reason) {
      setWorkOrderError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setWorkOrderWorking(false);
    }
  }, [loadWorkOrders, onRefresh]);

  if (isLoading && !detail) {
    return (
      <Card className="rounded-none">
        <CardContent className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          正在读取完整执行历史…
        </CardContent>
      </Card>
    );
  }

  if (!detail) {
    return (
      <Card className="rounded-none border-destructive/30">
        <CardContent className="flex flex-col items-center py-10 text-center">
          <AlertTriangle className="h-6 w-6 text-destructive" aria-hidden="true" />
          <div className="mt-3 text-sm font-medium">任务详情暂时无法读取</div>
          <p className="mt-1 text-xs text-muted-foreground">{error ?? '未知读取错误'}</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={onRefresh}>
            <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />重新读取
          </Button>
        </CardContent>
      </Card>
    );
  }

  const latestAttempt = [...detail.attempts].sort((left, right) => right.attemptNumber - left.attemptNumber)[0] ?? null;
  const pendingApprovals = detail.approvals.filter((approval) => approval.status === 'PENDING');
  const historicalApprovals = detail.approvals.filter((approval) => approval.status !== 'PENDING');
  const terminal = TERMINAL_STATUSES.has(detail.task.attemptStatus);
  const changeArtifacts = detail.artifacts.filter((artifact) => /SUMMARY|FILE|DIFF|CHANGE/i.test(artifact.artifactType));
  const testArtifacts = detail.artifacts.filter((artifact) => /TEST|BUILD|CHECK/i.test(artifact.artifactType));

  return (
    <Card className="rounded-none">
      <CardHeader className="gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="truncate text-base">{detail.task.title}</CardTitle>
            <Badge variant="outline">{terminal ? '任务结果' : '执行进度'}</Badge>
            {detail.availability === 'partial' && <Badge variant="secondary">部分数据可用</Badge>}
            {detail.task.archivedAt && <Badge variant="secondary">已归档</Badge>}
          </div>
          <CardDescription className="mt-1 whitespace-pre-wrap">{detail.task.objective}</CardDescription>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Badge variant="secondary">{executionStatusLabel(detail.task.attemptStatus)}</Badge>
            {terminal && <Badge variant="outline">{resolutionStatusLabel(detail.task.resolutionStatus)}</Badge>}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onRefresh} disabled={isRefreshing}>
          {isRefreshing
            ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            : <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />}
          刷新详情
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {!terminal && (
          <section className="border border-border/70 p-4">
            <div className="flex items-start gap-3">
              <Activity className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold">当前进度</h3>
                <p className="mt-1 text-sm text-foreground">{executionStatusLabel(detail.task.attemptStatus)}</p>
                <div className="mt-3 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  <span>开始时间：{latestAttempt?.startedAt ? new Date(latestAttempt.startedAt).toLocaleString() : '正在准备'}</span>
                  <span>最近更新：{latestAttempt?.lastHeartbeatAt ? new Date(latestAttempt.lastHeartbeatAt).toLocaleString() : '尚未收到运行更新'}</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {pendingApprovals.length > 0 && (
          <section className="border border-amber-500/30 bg-amber-500/5 p-4">
            <div className="mb-3 flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <h3 className="text-sm font-semibold">需要你确认的风险操作</h3>
            </div>
            <EvidenceList
              approvals={pendingApprovals}
              artifacts={[]}
              followUps={[]}
              activeCommand={activeCommand}
              onApprovalDecision={onApprovalDecision}
              readOnly={Boolean(detail.task.archivedAt)}
            />
          </section>
        )}

        {detail.task.runtimeHealthStatus === 'LOST' && !detail.task.archivedAt && (
          <div className="flex flex-col gap-3 border border-red-500/30 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-sm font-semibold text-red-700 dark:text-red-300">本次运行已失联，无法继续恢复</div>
              <p className="mt-1 text-xs text-muted-foreground">
                恢复操作会创建一次全新的执行；旧运行的迟到事件不会影响新执行。
              </p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              disabled={activeCommand !== null}
              onClick={() => void onRetry().catch(() => undefined)}
            >
              {activeCommand === 'retry' && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              创建新的执行
            </Button>
          </div>
        )}
        {detail.task.archivedAt && (
          <div className="border border-slate-500/30 bg-slate-500/5 p-3 text-sm">
            归档原因：{detail.task.archiveReason || '未填写'}
            {detail.task.archivedBy && <span className="ml-2 text-xs text-muted-foreground">操作者 {detail.task.archivedBy}</span>}
          </div>
        )}
        {(error || detail.warnings.length > 0) && (
          <div className="space-y-2">
            {error && (
              <div className="border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                最近一次详情刷新失败：{error}
              </div>
            )}
            {detail.warnings.map((warning, index) => (
              <div key={`${warning.code}-${index}`} className="border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                {warning.message}
              </div>
            ))}
          </div>
        )}

        {terminal && (
          <div className="grid gap-3 lg:grid-cols-2">
            <ResultSummary
              icon={FileCode2}
              title="改了什么"
              artifacts={changeArtifacts}
              empty="尚未提供结构化的改动摘要，请在技术详情中查看完整执行产物。"
            />
            <ResultSummary
              icon={FlaskConical}
              title="测试是否通过"
              artifacts={testArtifacts}
              empty="尚未提供结构化的测试报告，不能据此判定测试通过。"
            />
          </div>
        )}

        {workOrderError && <p className="text-xs text-amber-600">执行结果报告暂时无法读取：{workOrderError}</p>}
        {workOrders.some((workOrder) => workOrder.reports.length > 0) && projectId && (
          <section>
            <h3 className="mb-2 text-sm font-semibold">执行报告检查</h3>
            <WorkOrderHistory
              workOrders={workOrders}
              isWorking={workOrderWorking}
              onVerify={(workOrderId, reportId, decision, reason) => actOnWorkOrder(() => verifyWorkOrder(
                projectId, workOrderId, reportId, decision, reason,
              ))}
              onExtractStateCandidates={(reportId) => actOnWorkOrder(() => extractStateCandidates(projectId, reportId))}
            />
          </section>
        )}

        <section className="border-t border-border/60 pt-4">
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
            {terminal ? <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> : null}
            {terminal ? '最终结果验收与后续操作' : '执行操作'}
          </h3>
          <TaskExecutionActions
            task={detail.task}
            activeCommand={activeCommand}
            onCancel={onCancel}
            onRetry={onRetry}
            onFollowUp={onFollowUp}
            onAccept={onAccept}
            onArchive={onArchive}
          />
        </section>

        <details className="group border-t border-border/60 pt-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            技术详情
          </summary>
          <p className="mt-2 text-xs text-muted-foreground">包含完整执行次数、运行状态、内部编号、产物和跟进记录。</p>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <section>
              <h4 className="mb-2 text-sm font-semibold">完整执行过程</h4>
              <AttemptHistory attempts={detail.attempts} />
            </section>
            <section>
              <h4 className="mb-2 text-sm font-semibold">产物与跟进记录</h4>
              <EvidenceList
                approvals={historicalApprovals}
                artifacts={detail.artifacts}
                followUps={detail.followUps}
                activeCommand={activeCommand}
                onApprovalDecision={onApprovalDecision}
                readOnly={Boolean(detail.task.archivedAt)}
              />
            </section>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function ResultSummary({
  icon: Icon,
  title,
  artifacts,
  empty,
}: {
  icon: typeof FileCode2;
  title: string;
  artifacts: TaskCenterDetailArtifact[];
  empty: string;
}) {
  return (
    <section className="border border-border/70 p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="h-4 w-4 text-primary" aria-hidden="true" />{title}
      </h3>
      {artifacts.length === 0 ? (
        <p className="mt-3 text-xs leading-5 text-muted-foreground">{empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {artifacts.slice(0, 3).map((artifact) => (
            <div key={artifact.artifactId}>
              <div className="text-xs font-medium">{artifactTypeLabel(artifact.artifactType)}</div>
              <p className="mt-1 max-h-36 overflow-auto whitespace-pre-wrap text-xs leading-5 text-muted-foreground">
                {artifact.contentPlain || '已记录结果，无可显示的文本内容。'}
              </p>
            </div>
          ))}
          {artifacts.length > 3 && <p className="text-[11px] text-muted-foreground">其余 {artifacts.length - 3} 条记录见技术详情。</p>}
        </div>
      )}
    </section>
  );
}
