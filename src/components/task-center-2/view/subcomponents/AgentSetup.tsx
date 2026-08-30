import {
  AlertTriangle,
  ArrowRight,
  Bot,
  BrainCircuit,
  Check,
  CheckCircle2,
  ChevronDown,
  Eye,
  LockKeyhole,
  ShieldCheck,
  TerminalSquare,
  X,
  Zap,
} from 'lucide-react';

import { cn } from '../../../../lib/utils';
import type {
  TaskCenter2AccessMode,
  TaskCenter2AgentCatalog,
  TaskCenter2ApprovalMode,
  TaskCenter2ExecutionPreferences,
  TaskCenter2Executor,
} from '../../model/taskCenter2Model';
import {
  accessModeSupports,
  capabilityLabel,
} from '../../model/taskCenter2PermissionState';
import {
  executionPreset,
  executionPresetPatch,
  type TaskCenter2ExecutionPreset,
} from '../../model/taskCenter2ArtifactState';

type AgentSetupProps = {
  catalogs: TaskCenter2AgentCatalog[];
  preferences: TaskCenter2ExecutionPreferences;
  onChange: (patch: Partial<TaskCenter2ExecutionPreferences>) => void;
  requiredCapabilities: string[];
  requiresHumanApproval: boolean;
  missingCapabilities: string[];
  recommendedAccessMode: TaskCenter2AccessMode;
  canDispatch: boolean;
  compact?: boolean;
  attention?: boolean;
  showExecutionSettings?: boolean;
  onClose?: () => void;
};

const AGENTS: Array<{
  id: TaskCenter2Executor;
  name: string;
  description: string;
  icon: typeof Bot;
  accent: string;
}> = [
  { id: 'claude', name: 'Claude', description: '复杂改造与长任务', icon: BrainCircuit, accent: 'text-orange-500' },
  { id: 'codex', name: 'Codex', description: '代码实现与验证', icon: TerminalSquare, accent: 'text-emerald-500' },
  { id: 'opencode', name: 'OpenCode', description: '只读分析与检索', icon: Bot, accent: 'text-sky-500' },
];

const ACCESS_MODES: Array<{
  id: TaskCenter2AccessMode;
  name: string;
  description: string;
  icon: typeof Eye;
  tone: string;
}> = [
  { id: 'READ_ONLY', name: '只读分析', description: '只能读取和搜索代码', icon: Eye, tone: 'text-sky-500' },
  { id: 'STANDARD', name: '安全执行', description: '可改文件、运行测试', icon: ShieldCheck, tone: 'text-emerald-500' },
  { id: 'FULL', name: '完整工具', description: '额外开放 Shell 和 Git', icon: Zap, tone: 'text-amber-500' },
];

const APPROVAL_MODES: Array<{
  id: TaskCenter2ApprovalMode;
  name: string;
  description: string;
}> = [
  { id: 'MANUAL', name: '每次询问', description: 'Runtime 发出权限请求后暂停，等你决定' },
  { id: 'AUTO_SAFE', name: '安全规则自动', description: '读取、检索和内置安全命令可自动放行' },
  { id: 'AUTO_TRUSTED', name: '最高信任', description: '项目内操作通过硬安全检查后自动放行，不再逐次询问' },
];

const EXECUTION_PRESETS: Array<{
  id: Exclude<TaskCenter2ExecutionPreset, 'CUSTOM'>;
  name: string;
  description: string;
  boundary: string;
  icon: typeof Eye;
  tone: string;
}> = [
  {
    id: 'CAREFUL',
    name: '审慎查看',
    description: '只读，不修改项目',
    boundary: '权限请求逐次确认',
    icon: Eye,
    tone: 'text-sky-500',
  },
  {
    id: 'BALANCED',
    name: '安全执行',
    description: '可改文件、运行测试',
    boundary: '安全规则自动，其他询问',
    icon: ShieldCheck,
    tone: 'text-emerald-500',
  },
  {
    id: 'TRUSTED',
    name: '高度信任（最高）',
    description: '开放 Shell 与 Git',
    boundary: '可信规则自动；危险或越界操作仍拦截',
    icon: Zap,
    tone: 'text-amber-500',
  },
];

const ACCESS_LABELS: Record<TaskCenter2AccessMode, string> = {
  READ_ONLY: '只读分析',
  STANDARD: '安全执行',
  FULL: '完整工具',
};

export default function AgentSetup({
  catalogs,
  preferences,
  onChange,
  requiredCapabilities,
  requiresHumanApproval,
  missingCapabilities,
  recommendedAccessMode,
  canDispatch,
  compact = false,
  attention = false,
  showExecutionSettings = true,
  onClose,
}: AgentSetupProps) {
  const selectedCatalog = catalogs.find((catalog) => catalog.executor === preferences.executor);
  const models = selectedCatalog?.models.OPTIONS ?? [];
  const selectedAgentReady = Boolean(selectedCatalog?.installed && selectedCatalog.authenticated);
  const selectedModelReady = Boolean(preferences.modelAlias);
  const hasRequirements = requiredCapabilities.length > 0;
  const incompatibleOpenCode = preferences.executor === 'opencode' && missingCapabilities.length > 0;
  const selectedPreset = executionPreset(preferences);
  const selectedPresetLabel = EXECUTION_PRESETS.find((preset) => preset.id === selectedPreset)?.name ?? '自定义';

  return (
    <section
      id="task-center-2-agent-setup"
      tabIndex={-1}
      className={cn(
      'rounded-2xl border border-border/70 bg-card/70 shadow-sm transition duration-300',
      compact ? 'p-4' : 'p-5 sm:p-6',
      attention && 'shadow-lg shadow-primary/10 ring-4 ring-primary/30',
    )}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Bot className="h-4 w-4 text-primary" />
            {hasRequirements ? '启动配置' : '谁来执行'}
          </div>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {hasRequirements ? '先把 Agent、模型和执行权限配齐，再从上方启动。' : '选择 Agent、模型和它可以使用的工具。'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            后续执行设置
          </span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="收起 Agent 与工具设置"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-border/60 text-muted-foreground transition hover:bg-accent hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {hasRequirements && (
        <div className={cn(
          'mb-4 rounded-xl border p-3.5',
          canDispatch
            ? 'border-emerald-500/25 bg-emerald-500/[0.07]'
            : 'border-amber-500/25 bg-amber-500/[0.07]',
        )}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className={cn(
                'flex items-center gap-2 text-sm font-semibold',
                canDispatch ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400',
              )}>
                {canDispatch ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                {canDispatch
                  ? '启动检查通过'
                  : incompatibleOpenCode
                    ? '当前 Agent 不支持这个步骤'
                    : missingCapabilities.length > 0
                      ? '当前权限不足，暂时不能启动'
                      : !selectedAgentReady
                        ? 'Agent 尚未就绪'
                        : '还没有可用模型'}
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                {canDispatch
                  ? '配置已经满足当前步骤。现在没有待确认请求，可以直接从上方启动 Agent。'
                  : incompatibleOpenCode
                    ? `本步骤需要${missingCapabilities.map(capabilityLabel).join('、')}，请改用 Claude 或 Codex。`
                    : missingCapabilities.length > 0
                      ? `本步骤需要${missingCapabilities.map(capabilityLabel).join('、')}；选择“${ACCESS_LABELS[recommendedAccessMode]}”即可。`
                      : !selectedAgentReady
                        ? '请先选择已经安装并登录的 Agent。'
                        : '请从下方选择一个可用模型。'}
              </p>
            </div>
            {!canDispatch && missingCapabilities.length > 0 && !incompatibleOpenCode && (
              <button
                type="button"
                onClick={() => onChange({ accessMode: recommendedAccessMode })}
                className="inline-flex h-9 flex-none items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
              >
                启用{ACCESS_LABELS[recommendedAccessMode]}<ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {[
              { label: 'Agent', ready: selectedAgentReady, detail: selectedAgentReady ? '已就绪' : '未就绪' },
              { label: '模型', ready: selectedModelReady, detail: selectedModelReady ? preferences.modelAlias : '未选择' },
              { label: '执行权限', ready: missingCapabilities.length === 0, detail: missingCapabilities.length === 0 ? '满足步骤' : `缺少 ${missingCapabilities.map(capabilityLabel).join('、')}` },
            ].map((check) => (
              <div key={check.label} className="flex min-w-0 items-center gap-2 rounded-lg bg-background/55 px-3 py-2 text-[11px]">
                <span className={cn('h-2 w-2 flex-none rounded-full', check.ready ? 'bg-emerald-500' : 'bg-amber-500')} />
                <span className="font-medium text-foreground">{check.label}</span>
                <span className="truncate text-muted-foreground">{check.detail}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-3">
        {AGENTS.map((agent) => {
          const catalog = catalogs.find((candidate) => candidate.executor === agent.id);
          const ready = Boolean(catalog?.installed && catalog.authenticated);
          const selected = preferences.executor === agent.id;
          const Icon = agent.icon;
          return (
            <button
              key={agent.id}
              type="button"
              data-agent-id={agent.id}
              onClick={() => onChange({ executor: agent.id })}
              className={cn(
                'relative rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                selected
                  ? 'border-primary/60 bg-primary/[0.07] shadow-sm'
                  : 'border-border/70 bg-background/60 hover:border-border hover:bg-accent/50',
              )}
            >
              {selected && (
                <span className="absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="h-3 w-3" strokeWidth={3} />
                </span>
              )}
              <Icon className={cn('mb-2 h-5 w-5', agent.accent)} />
              <div className="pr-5 text-sm font-semibold text-foreground">{agent.name}</div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">{agent.description}</div>
              <div className={cn(
                'mt-2 flex items-center gap-1.5 text-[10px] font-medium',
                ready ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground',
              )}>
                <span className={cn('h-1.5 w-1.5 rounded-full', ready ? 'bg-emerald-500' : 'bg-muted-foreground/50')} />
                {catalog?.error ? '状态未知' : ready ? '已就绪' : catalog?.installed ? '需要登录' : '尚未安装'}
              </div>
            </button>
          );
        })}
      </div>

      <div className={cn(
        'mt-4 grid gap-4',
        showExecutionSettings && 'lg:grid-cols-[minmax(280px,0.65fr)_minmax(0,1.35fr)]',
      )}>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-foreground">大模型</span>
          <select
            value={preferences.modelAlias}
            onChange={(event) => onChange({ modelAlias: event.target.value })}
            className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition focus:border-primary/60 focus:ring-2 focus:ring-primary/15"
          >
            {models.length === 0 && <option value="">暂无可用模型</option>}
            {models.map((model) => (
              <option key={model.value} value={model.value}>{model.label}</option>
            ))}
          </select>
          <p className="mt-1.5 truncate text-[11px] text-muted-foreground">
            {selectedCatalog?.email ?? selectedCatalog?.error ?? '读取本机 Agent 配置'}
          </p>
        </label>

        {showExecutionSettings && <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-foreground">
            执行模式
            <span className="font-normal text-muted-foreground">一次选择同时设置工具范围和确认规则</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            {EXECUTION_PRESETS.map((preset) => {
              const selected = selectedPreset === preset.id;
              const disabled = preferences.executor === 'opencode' && preset.id !== 'CAREFUL';
              const patch = executionPresetPatch(preset.id);
              const supportsCurrentStep = accessModeSupports(patch.accessMode, requiredCapabilities);
              const Icon = preset.icon;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange(patch)}
                  className={cn(
                    'rounded-lg border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-40',
                    selected && supportsCurrentStep && 'border-primary/60 bg-primary/[0.07]',
                    selected && !supportsCurrentStep && 'border-amber-500/50 bg-amber-500/[0.07]',
                    !selected && 'border-border/70 hover:bg-accent/50',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Icon className={cn('h-3.5 w-3.5', preset.tone)} />
                    <span className="text-xs font-semibold text-foreground">{preset.name}</span>
                    {hasRequirements && supportsCurrentStep && <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 dark:text-emerald-400">工具范围满足</span>}
                    {selected && !supportsCurrentStep && <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-600 dark:text-amber-400">权限不够</span>}
                  </div>
                  <div className="mt-1 text-[10px] leading-4 text-foreground/80">{preset.description}</div>
                  <div className="mt-1 text-[10px] leading-4 text-muted-foreground">{preset.boundary}</div>
                </button>
              );
            })}
          </div>
          {selectedPreset === 'TRUSTED' && (
            <p className="mt-2 text-[10px] leading-4 text-amber-600 dark:text-amber-400">
              最高模式不会再弹逐次授权；项目外路径、凭据文件、危险删除、上传和无法安全解析的组合命令仍会被直接拦截。
            </p>
          )}
          {selectedPreset === 'CUSTOM' && (
            <p className="mt-2 text-[10px] leading-4 text-muted-foreground">
              当前是自定义组合：工具范围和确认规则分别设置，不会把“需要完整工具”自动理解为“高度信任”。
            </p>
          )}
        </div>}
      </div>

      {showExecutionSettings && <details className="group mt-4 border-t border-border/60 pt-3">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-lg px-2 py-2 text-xs transition hover:bg-accent/40">
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            <LockKeyhole className="h-3.5 w-3.5 text-muted-foreground" />
            高级：自定义工具范围与确认规则
          </span>
          <span className="inline-flex items-center gap-2 text-muted-foreground">
            当前：{selectedPresetLabel}
            <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
          </span>
        </summary>
        <div className="px-2 pb-1 pt-2">
          <div className="mb-3 rounded-lg border border-border/60 bg-background/45 px-3 py-2 text-[11px] leading-5 text-muted-foreground">
            {requiresHumanApproval
              ? '本步骤运行时可能触发敏感操作，但现在没有待确认项。启动后真正需要你决定时，页面顶部会出现“允许 / 拒绝”。'
              : '这里决定 Agent 启动后如何处理敏感操作；它不是当前待确认请求。'}
          </div>
          <div className="mb-2 text-[11px] font-semibold text-foreground">可使用的工具</div>
          <div className="grid gap-2 sm:grid-cols-3">
            {ACCESS_MODES.map((mode) => {
              const selected = preferences.accessMode === mode.id;
              const disabled = preferences.executor === 'opencode' && mode.id !== 'READ_ONLY';
              const supportsCurrentStep = accessModeSupports(mode.id, requiredCapabilities);
              const recommended = hasRequirements && mode.id === recommendedAccessMode;
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange({ accessMode: mode.id })}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left transition disabled:cursor-not-allowed disabled:opacity-40',
                    selected && supportsCurrentStep && 'border-primary/60 bg-primary/[0.07]',
                    selected && !supportsCurrentStep && 'border-amber-500/50 bg-amber-500/[0.07]',
                    !selected && 'border-border/70 hover:bg-accent/50',
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <Icon className={cn('h-3.5 w-3.5', mode.tone)} />{mode.name}
                    {recommended && <span className="rounded bg-emerald-500/10 px-1.5 py-0.5 text-[9px] font-medium text-emerald-600 dark:text-emerald-400">当前步骤所需</span>}
                  </div>
                  <div className="mt-1 text-[10px] leading-4 text-muted-foreground">{mode.description}</div>
                </button>
              );
            })}
          </div>
          <div className="mb-2 mt-4 text-[11px] font-semibold text-foreground">遇到权限请求时</div>
          <div className="grid gap-2 sm:grid-cols-3">
            {APPROVAL_MODES.map((mode) => {
              const selected = preferences.approvalMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChange({ approvalMode: mode.id })}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left transition',
                    selected ? 'border-primary/60 bg-primary/[0.07]' : 'border-border/70 hover:bg-accent/50',
                  )}
                >
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <span className={cn('h-1.5 w-1.5 rounded-full', selected ? 'bg-primary' : 'bg-muted-foreground/40')} />
                    {mode.name}
                  </div>
                  <div className="mt-1 text-[10px] leading-4 text-muted-foreground">{mode.description}</div>
                </button>
              );
            })}
          </div>
        </div>
      </details>}
    </section>
  );
}
