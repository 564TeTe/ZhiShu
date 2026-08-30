import { Check, CircleHelp, LoaderCircle, ShieldCheck, Zap } from 'lucide-react';

import { cn } from '../../../../lib/utils';
import type {
  TaskCenter2ApprovalMode,
  TaskCenter2ExecutionPreferences,
} from '../../model/taskCenter2Model';

type ExecutionPermissionDockProps = {
  preferences: TaskCenter2ExecutionPreferences;
  projectPolicyMode: TaskCenter2ApprovalMode | null;
  activeAttemptMode: string | null;
  activeAttemptNumber: number | null;
  running: boolean;
  saving: boolean;
  saveError: string | null;
  onRetrySave: () => void;
  onChange: (patch: Partial<TaskCenter2ExecutionPreferences>) => void;
  onOpenFullSettings: () => void;
};

const MODES: Array<{
  id: TaskCenter2ApprovalMode;
  name: string;
  description: string;
  icon: typeof CircleHelp;
  tone: string;
}> = [
  {
    id: 'MANUAL',
    name: '每次确认',
    description: '所有可授权操作都先暂停，由你决定',
    icon: CircleHelp,
    tone: 'text-sky-500',
  },
  {
    id: 'AUTO_SAFE',
    name: '安全操作自动',
    description: '读取、检索、测试和构建自动，其他操作询问',
    icon: ShieldCheck,
    tone: 'text-emerald-500',
  },
  {
    id: 'AUTO_TRUSTED',
    name: '最高信任',
    description: '代码级检查通过后自动；越界和已知高风险直接拒绝',
    icon: Zap,
    tone: 'text-amber-500',
  },
];

const MODE_LABELS: Record<TaskCenter2ApprovalMode, string> = {
  MANUAL: '每次确认',
  AUTO_SAFE: '安全操作自动',
  AUTO_TRUSTED: '最高信任',
};

const ACCESS_LABELS: Record<TaskCenter2ExecutionPreferences['accessMode'], string> = {
  READ_ONLY: '只读工具',
  STANDARD: '安全执行工具',
  FULL: '完整工具',
};

function isApprovalMode(value: string | null): value is TaskCenter2ApprovalMode {
  return value === 'MANUAL' || value === 'AUTO_SAFE' || value === 'AUTO_TRUSTED';
}

export default function ExecutionPermissionDock({
  preferences,
  projectPolicyMode,
  activeAttemptMode,
  activeAttemptNumber,
  running,
  saving,
  saveError,
  onRetrySave,
  onChange,
  onOpenFullSettings,
}: ExecutionPermissionDockProps) {
  const activeMode = isApprovalMode(activeAttemptMode) ? activeAttemptMode : null;
  const currentAttemptDiffers = running && activeMode !== null && activeMode !== preferences.approvalMode;
  const projectDiffers = projectPolicyMode !== null && projectPolicyMode !== preferences.approvalMode;

  return (
    <section id="task-center-2-permission" className="sticky top-16 z-20 scroll-mt-24 rounded-2xl border border-border/70 bg-card/95 p-3 shadow-lg shadow-background/20 backdrop-blur-xl sm:p-4 xl:top-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">授权方式</h2>
            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              全流程常驻
            </span>
            <span className="rounded-full border border-border/70 bg-background/70 px-2 py-0.5 text-[10px] text-muted-foreground">
              {ACCESS_LABELS[preferences.accessMode]}
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            随时切换项目后续执行的授权规则；Agent、模型和工具范围可在完整设置中调整。
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenFullSettings}
          className="rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs font-medium text-foreground transition hover:border-primary/35 hover:bg-primary/[0.05]"
        >
          Agent 与工具设置
        </button>
      </div>

      <div className="mt-3 grid gap-2 md:grid-cols-3">
        {MODES.map((mode) => {
          const selected = preferences.approvalMode === mode.id;
          const Icon = mode.icon;
          return (
            <button
              key={mode.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange({ approvalMode: mode.id })}
              className={cn(
                'relative rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                selected
                  ? 'border-primary/55 bg-primary/[0.08] shadow-sm'
                  : 'border-border/65 bg-background/45 hover:border-border hover:bg-accent/40',
              )}
            >
              <div className="flex items-center gap-2">
                <Icon className={cn('h-4 w-4', mode.tone)} />
                <span className="text-xs font-semibold text-foreground">{mode.name}</span>
                {selected && <Check className="ml-auto h-3.5 w-3.5 text-primary" />}
              </div>
              <p className="mt-1 text-[10px] leading-4 text-muted-foreground">{mode.description}</p>
            </button>
          );
        })}
      </div>

      <div className={cn(
        'mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border px-3 py-2 text-[10px] leading-4',
        saveError
          ? 'border-destructive/25 bg-destructive/[0.06] text-destructive'
          : 'border-border/60 bg-background/45 text-muted-foreground',
      )}>
        {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
        <span>
          {saveError
            ? `项目策略未保存：${saveError}`
            : saving
              ? '正在保存项目授权策略…'
              : projectDiffers
                ? `页面已选“${MODE_LABELS[preferences.approvalMode]}”，项目当前仍是“${MODE_LABELS[projectPolicyMode]}”；启动前会再次同步。`
                : `项目后续执行：${MODE_LABELS[preferences.approvalMode]}`}
        </span>
        {saveError && (
          <button
            type="button"
            onClick={onRetrySave}
            disabled={saving}
            className="rounded-md border border-destructive/30 px-2 py-1 font-medium transition hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            重试保存
          </button>
        )}
        {running && activeMode && (
          <span className={cn('font-medium', currentAttemptDiffers ? 'text-amber-600 dark:text-amber-400' : 'text-foreground/80')}>
            第 {activeAttemptNumber ?? 1} 轮已冻结为“{MODE_LABELS[activeMode]}”{currentAttemptDiffers ? '，当前切换从下一轮生效' : ''}
          </span>
        )}
        <span className="ml-auto">最高信任仍拦截已知凭据、越界、危险删除和上传；代码检查不能替代 OS 级生产沙箱。</span>
      </div>
    </section>
  );
}
