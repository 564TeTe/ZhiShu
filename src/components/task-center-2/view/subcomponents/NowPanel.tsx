import {
  ArrowRight,
  Bot,
  CheckCircle2,
  CircleAlert,
  Clock3,
  FileCheck2,
  LoaderCircle,
  MessageSquarePlus,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';

import { Button } from '../../../../shared/view/ui';
import type { TaskCenter2Workspace } from '../../hooks/useTaskCenter2Workspace';
import { capabilityLabel } from '../../model/taskCenter2PermissionState';

type NowPanelProps = {
  workspace: TaskCenter2Workspace;
  onCompose: (purpose: 'new-task' | 'replan', initialObjective?: string) => void;
  onRequestFollowUp: () => void;
  onConfigureAgent: () => void;
  onUseRecommendedAccess: () => void;
  attention: boolean;
};

const ACCESS_LABELS = {
  READ_ONLY: '只读分析',
  STANDARD: '安全执行',
  FULL: '完整工具',
} as const;

const AGENT_LABELS = { claude: 'Claude', codex: 'Codex', opencode: 'OpenCode' } as const;

export default function NowPanel({
  workspace,
  onCompose,
  onRequestFollowUp,
  onConfigureAgent,
  onUseRecommendedAccess,
  attention,
}: NowPanelProps) {
  const {
    snapshot,
    preferences,
    pendingProposal,
    pendingApproval,
    reportToVerify,
    taskToAccept,
    taskToFollowUp,
    readyNode,
    failedWorkOrder,
    activeWorkOrder,
    selectedCatalog,
    canDispatch,
    missingCapabilities,
    recommendedAccessMode,
    busyAction,
  } = workspace;
  const unavailable = snapshot.dashboard?.unavailableReason;
  const busy = Boolean(busyAction);

  let icon = <ArrowRight className="h-5 w-5" />;
  let eyebrow = '下一步';
  let title = '描述你想完成的目标';
  let description = '项目可以持续创建任务。说清结果后，知枢会先给你看执行步骤。';
  let actionLabel = '开始描述';
  let actionDisabled = false;
  let actionVariant: 'default' | 'destructive' = 'default';
  let action: () => void = () => onCompose('new-task');
  let secondary: { label: string; action: () => void; danger?: boolean } | null = null;
  let showExecutionSetup = false;

  if (unavailable === 'PROJECT_NOT_REGISTERED') {
    icon = <Play className="h-5 w-5" />;
    title = '为当前项目启用任务中心 2';
    description = '只创建执行登记，不会改动旧任务中心或已有任务。';
    actionLabel = '启用当前项目';
    action = () => { void workspace.registerProject(); };
  } else if (unavailable) {
    icon = <CircleAlert className="h-5 w-5" />;
    title = '执行服务暂时不可用';
    description = snapshot.dashboard?.warnings[0]?.message ?? '请检查 Control Plane 与 Runtime 状态。';
    actionLabel = '重新检查';
    action = () => { void workspace.refresh(); };
  } else if (pendingProposal) {
    icon = <FileCheck2 className="h-5 w-5" />;
    title = `确认这 ${pendingProposal.payload.nodes.length} 个步骤`;
    description = '确认后才会进入执行；Agent 不会在你确认前改动项目。';
    actionLabel = '确认方案';
    action = () => { void workspace.publishProposal(); };
    secondary = { label: '返回重新描述', action: () => { void workspace.rejectProposal(); } };
  } else if (pendingApproval) {
    icon = <ShieldAlert className="h-5 w-5" />;
    title = `是否允许 ${pendingApproval.toolName}`;
    description = preferences.approvalMode === 'AUTO_TRUSTED'
      ? `风险等级：${pendingApproval.riskLevel || '未知'}。这项请求来自已经按旧授权快照启动的当前轮次；你刚切换的“最高信任”从下一次启动生效，请处理完这一次。`
      : `风险等级：${pendingApproval.riskLevel || '未知'}。Agent 已暂停，等待你的决定。`;
    actionLabel = '允许这次操作';
    action = () => { void workspace.decideApproval('APPROVED'); };
    secondary = { label: '拒绝操作', action: () => { void workspace.decideApproval('DENIED'); }, danger: true };
  } else if (reportToVerify) {
    const evidenceCount = reportToVerify.report.systemEvidence.length;
    if (evidenceCount === 0) {
      icon = <ShieldAlert className="h-5 w-5" />;
      eyebrow = '证据不足';
      title = '这一步还不能通过';
      description = 'Agent 只有执行声明，没有 Runtime 实际观察到的文件改动、差异或测试结果。请把本步骤退回，再继续修改。';
      actionLabel = '标记不通过，返回调整';
      actionVariant = 'destructive';
      action = () => { void workspace.verifyReport('FAILED'); };
    } else {
      icon = <FileCheck2 className="h-5 w-5" />;
      title = '核对 Agent 的执行证据';
      description = `已收集 ${evidenceCount} 条系统证据。请先查看证据内容，再决定是否通过。`;
      actionLabel = '证据核对通过';
      action = () => { void workspace.verifyReport('PASSED'); };
      secondary = { label: '证据不通过', action: () => { void workspace.verifyReport('FAILED'); }, danger: true };
    }
  } else if (taskToAccept) {
    icon = <CheckCircle2 className="h-5 w-5" />;
    title = '这一轮结果符合目标吗？';
    description = `这是第 ${taskToAccept.attemptNumber ?? 1} 轮结果。满意就结束；不满意就写下问题，Agent 会带着现有上下文继续下一轮。`;
    actionLabel = '已解决，完成任务';
    action = () => { void workspace.acceptResult(); };
    secondary = { label: '还没解决，继续修改', action: onRequestFollowUp };
  } else if (taskToFollowUp) {
    icon = <MessageSquarePlus className="h-5 w-5" />;
    eyebrow = failedWorkOrder ? '本轮没有完成' : '任务仍可继续';
    title = failedWorkOrder ? '告诉 Agent 哪里没解决' : '继续完善这个任务';
    description = `第 ${taskToFollowUp.attemptNumber ?? 1} 轮已经结束，执行记录不会丢失；提交反馈后会创建新一轮执行。`;
    actionLabel = '继续修改';
    action = onRequestFollowUp;
    if (failedWorkOrder) {
      secondary = { label: '调整整个方案', action: () => onCompose('replan', workspace.activePlan?.objective) };
    }
  } else if (readyNode) {
    showExecutionSetup = true;
    icon = <Play className="h-5 w-5" />;
    title = canDispatch ? `可以启动：${readyNode.title}` : `启动前还差一步：${readyNode.title}`;
    if (missingCapabilities.length > 0 && preferences.executor === 'opencode') {
      description = `本步骤需要${missingCapabilities.map(capabilityLabel).join('、')}；OpenCode 只支持只读分析。请改用 Claude 或 Codex。`;
      actionLabel = '选择 Claude 或 Codex';
      action = onConfigureAgent;
    } else if (missingCapabilities.length > 0) {
      description = `当前“${ACCESS_LABELS[preferences.accessMode]}”缺少${missingCapabilities.map(capabilityLabel).join('、')}。切换为“${ACCESS_LABELS[recommendedAccessMode]}”即可满足本步骤。`;
      actionLabel = `启用${ACCESS_LABELS[recommendedAccessMode]}`;
      action = onUseRecommendedAccess;
      secondary = { label: '查看全部启动设置', action: onConfigureAgent };
    } else if (canDispatch) {
      description = readyNode.requiresHumanApproval
        ? preferences.approvalMode === 'AUTO_TRUSTED'
          ? `${AGENT_LABELS[preferences.executor]} 已配置完成。最高信任会自动放行项目内安全边界内的操作；危险或越界请求会直接拦截。`
          : `${AGENT_LABELS[preferences.executor]} 已配置完成。现在无需确认；启动后真正触发待授权操作时，页面会显示“允许 / 拒绝”。`
        : `${AGENT_LABELS[preferences.executor]} 已配置完成，将使用${ACCESS_LABELS[preferences.accessMode]}开始执行。`;
      actionLabel = '启动 Agent';
      action = () => { void workspace.dispatchReadyNode(); };
    } else {
      description = selectedCatalog?.authenticated
        ? `请为 ${AGENT_LABELS[preferences.executor]} 选择一个可用模型。`
        : `请先完成 ${AGENT_LABELS[preferences.executor]} 的安装和登录。`;
      actionLabel = selectedCatalog?.authenticated ? '选择可用模型' : '检查 Agent 配置';
      action = onConfigureAgent;
    }
  } else if (activeWorkOrder && ['CLAIMED', 'DISPATCHING', 'DISPATCHED', 'RUNNING'].includes(activeWorkOrder.status)) {
    icon = <LoaderCircle className="h-5 w-5 animate-spin" />;
    eyebrow = 'Agent 正在工作';
    title = activeWorkOrder.title;
    description = '顶部“最新进度”会持续显示当前动作；完整工具调用、审批和产物保留在实时执行台。';
    actionLabel = '执行中';
    actionDisabled = true;
    action = () => undefined;
  } else if (failedWorkOrder) {
    icon = <CircleAlert className="h-5 w-5" />;
    eyebrow = '本步骤未通过';
    title = `“${failedWorkOrder.title}”需要调整`;
    description = failedWorkOrder.statusReason || '执行没有形成可验收结果。调整目标、Agent 或权限后重新生成方案。';
    actionLabel = '调整并重新规划';
    action = () => onCompose('replan', workspace.activePlan?.objective);
  } else if (workspace.activePlan) {
    icon = <CheckCircle2 className="h-5 w-5" />;
    eyebrow = '当前任务已结束';
    title = '可以继续创建下一个任务';
    description = '这个项目没有次数限制。旧任务、每轮执行和证据都保留在任务记录中。';
    actionLabel = '新建任务';
    action = () => onCompose('new-task');
  }

  return (
    <section
      id="task-center-2-next-action"
      tabIndex={-1}
      className={`rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/[0.09] via-card to-card p-4 shadow-sm transition duration-300 sm:p-5 ${attention ? 'shadow-lg shadow-primary/10 ring-4 ring-primary/30' : ''}`}
    >
      <div className="grid items-center gap-4 lg:grid-cols-[48px_minmax(0,1fr)_minmax(220px,300px)]">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
          {icon}
        </div>

        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">{eyebrow}</p>
          <h3 className="mt-1 text-lg font-semibold leading-7 text-foreground">{title}</h3>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
          {showExecutionSetup && readyNode && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/65 px-2.5 py-1 font-medium text-foreground">
                <Bot className="h-3.5 w-3.5 text-primary" />{AGENT_LABELS[preferences.executor]}
              </span>
              <span className="max-w-[260px] truncate rounded-full bg-muted px-2.5 py-1">{preferences.modelAlias || '尚未选择模型'}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">{ACCESS_LABELS[preferences.accessMode]}</span>
              <span className="rounded-full bg-muted px-2.5 py-1">
                {preferences.approvalMode === 'MANUAL' ? '操作需确认' : preferences.approvalMode === 'AUTO_SAFE' ? '安全操作自动' : '高度信任'}
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <Button
            type="button"
            data-current-action-primary="true"
            variant={actionVariant}
            className="h-11 w-full rounded-xl"
            disabled={busy || actionDisabled}
            onClick={action}
          >
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
            {busy ? '处理中…' : actionLabel}
            {!busy && !actionDisabled ? <ArrowRight className="h-4 w-4" /> : null}
          </Button>
          {secondary && (
            <button
              type="button"
              disabled={busy}
              onClick={secondary.action}
              className={secondary.danger
                ? 'mt-1.5 w-full py-2 text-xs font-medium text-destructive transition hover:opacity-80 disabled:opacity-50'
                : 'mt-1.5 w-full py-2 text-xs font-medium text-primary transition hover:opacity-80 disabled:opacity-50'}
            >
              {secondary.label}
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <Clock3 className="h-3.5 w-3.5" />每 8 秒自动刷新
        </span>
        <button type="button" onClick={() => { void workspace.refresh(); }} className="inline-flex items-center gap-1 hover:text-foreground">
          <RotateCcw className="h-3 w-3" />立即刷新
        </button>
      </div>
    </section>
  );
}
