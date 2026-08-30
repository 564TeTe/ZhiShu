import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clipboard,
  Clock3,
  Code2,
  Eye,
  FileCode2,
  FolderOpen,
  LoaderCircle,
  Maximize2,
  RefreshCw,
  SearchCheck,
  ShieldAlert,
  TerminalSquare,
  Wrench,
  X,
} from 'lucide-react';

import { cn } from '../../../../lib/utils';
import { api } from '../../../../utils/api';
import { copyTextToClipboard } from '../../../../utils/clipboard';
import { getPreviewKind, getPreviewMimeType, type PreviewKind } from '../../../code-editor/utils/previewableFile';
import type { TaskCenter2ExecutionDetailState } from '../../hooks/useTaskCenter2ExecutionDetail';
import {
  artifactContent,
  artifactLabel,
  artifactPath,
  groupErrorArtifacts,
  sortArtifactsForDisplay,
} from '../../model/taskCenter2ArtifactState';
import type {
  TaskCenter2DetailArtifact,
  TaskCenter2ExecutionEvent,
  TaskCenter2WorkOrder,
} from '../../model/taskCenter2Model';

type ExecutionConsoleProps = {
  projectId: string;
  workOrder: TaskCenter2WorkOrder;
  state: TaskCenter2ExecutionDetailState;
  live: boolean;
  onFileOpen?: (filePath: string) => void | Promise<void>;
  openRequestNonce?: number;
  acceptanceCriteria?: string[];
};

type ExecutionFocusBarProps = {
  workOrder: TaskCenter2WorkOrder;
  state: TaskCenter2ExecutionDetailState;
  live: boolean;
  onOpen: () => void;
};

type ArtifactWorkspaceProps = {
  projectId: string;
  artifacts: TaskCenter2DetailArtifact[];
  errorMessage: string | null | undefined;
  onFileOpen?: (filePath: string) => void | Promise<void>;
  acceptanceCriteria: string[];
};

const TERMINAL_STATUSES = new Set(['SUCCEEDED', 'FAILED', 'LOST', 'ABORTED']);

const EVENT_LABELS: Record<TaskCenter2ExecutionEvent['eventType'], string> = {
  RUN_STARTED: 'Agent 已开始执行',
  RUNTIME_HEARTBEAT: 'Runtime 连接正常',
  AGENT_STATUS: 'Agent 状态更新',
  COMMAND_COMPLETED: '工具执行完成',
  ARTIFACT_PUBLISHED: '形成执行产物',
  APPROVAL_REQUIRED: '等待权限确认',
  APPROVAL_RESOLVED: '权限请求已处理',
  ERROR: '执行出现错误',
  RUN_COMPLETED: 'Agent 执行完成',
  RUN_FAILED: 'Agent 执行失败',
  RUN_ABORTED: '执行已终止',
};

function formatTime(value: string | null | undefined): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatBytes(value: number | null): string | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function textValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function eventDescription(event: TaskCenter2ExecutionEvent): string {
  const { payload } = event;
  switch (event.eventType) {
    case 'AGENT_STATUS': {
      const toolName = textValue(payload.toolName);
      const text = textValue(payload.text);
      if (payload.kind === 'tool_use' && toolName) return `正在使用 ${toolName}`;
      return text ?? 'Agent 正在处理当前步骤';
    }
    case 'COMMAND_COMPLETED': {
      const toolName = textValue(payload.toolName) ?? '工具';
      return payload.isError === true ? `${toolName} 返回错误` : `${toolName} 已成功返回`;
    }
    case 'ARTIFACT_PUBLISHED':
      return `已记录 ${textValue(payload.artifactType) ?? '执行产物'}，可在产物工作区审查`;
    case 'APPROVAL_REQUIRED':
      return `${textValue(payload.toolName) ?? '敏感操作'} 已暂停，等待你的决定`;
    case 'APPROVAL_RESOLVED':
      return `处理结果：${textValue(payload.decision) ?? '已完成'}`;
    case 'ERROR':
      return textValue(payload.message) ?? textValue(payload.error) ?? 'Runtime 报告了一条错误';
    case 'RUN_COMPLETED':
      return 'Runtime 已确认本轮运行正常结束';
    case 'RUN_FAILED':
      return textValue(payload.message) ?? 'Runtime 已确认本轮运行失败';
    case 'RUN_ABORTED':
      return textValue(payload.reason) ?? '本次运行已被终止';
    case 'RUNTIME_HEARTBEAT':
      return 'Runtime 最近一次真实存活信号';
    default:
      return '执行环境已建立，正在等待 Agent 输出';
  }
}

function eventIcon(eventType: TaskCenter2ExecutionEvent['eventType']) {
  if (eventType === 'RUN_STARTED' || eventType === 'AGENT_STATUS') return Bot;
  if (eventType === 'COMMAND_COMPLETED') return Wrench;
  if (eventType === 'ARTIFACT_PUBLISHED') return FileCode2;
  if (eventType === 'APPROVAL_REQUIRED' || eventType === 'APPROVAL_RESOLVED') return ShieldAlert;
  if (eventType === 'ERROR' || eventType === 'RUN_FAILED' || eventType === 'RUN_ABORTED') return AlertTriangle;
  if (eventType === 'RUN_COMPLETED') return CheckCircle2;
  if (eventType === 'RUNTIME_HEARTBEAT') return Activity;
  return Circle;
}

function eventTone(eventType: TaskCenter2ExecutionEvent['eventType']): string {
  if (eventType === 'ERROR' || eventType === 'RUN_FAILED' || eventType === 'RUN_ABORTED') {
    return 'border-destructive/30 bg-destructive/[0.06] text-destructive';
  }
  if (eventType === 'APPROVAL_REQUIRED') return 'border-amber-500/30 bg-amber-500/[0.07] text-amber-500';
  if (eventType === 'RUN_COMPLETED') return 'border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-500';
  return 'border-primary/20 bg-primary/[0.06] text-primary';
}

function executionStatus(status: string): string {
  const labels: Record<string, string> = {
    PENDING: '准备中', STARTING: '正在启动', CLAIMED: '已领取', DISPATCHING: '正在分派',
    DISPATCHED: '已分派', RUNNING: '执行中', WAITING_APPROVAL: '等待确认',
    SUCCEEDED: '执行完成', AWAITING_VERIFICATION: '等待核对', VERIFIED: '已验证',
    REJECTED: '未通过', FAILED: '失败', LOST: '失联', ABORTED: '已终止',
  };
  return labels[status] ?? status.replace(/_/g, ' ');
}

function buildTimeline(
  state: TaskCenter2ExecutionDetailState,
  latestAttempt: TaskCenter2ExecutionDetailState['detail'] extends infer _ ? NonNullable<TaskCenter2ExecutionDetailState['detail']>['attempts'][number] | null : never,
): TaskCenter2ExecutionEvent[] {
  const detail = state.detail;
  if (!detail) return [];
  const attemptId = latestAttempt?.attemptId;
  let relevant = attemptId ? detail.events.filter((event) => event.attemptId === attemptId) : detail.events;
  if (relevant.length === 0 && latestAttempt) {
    const runtimeRunId = latestAttempt.runtimeRunId ?? '';
    const facts: TaskCenter2ExecutionEvent[] = [];
    const addFact = (
      eventId: string,
      eventType: TaskCenter2ExecutionEvent['eventType'],
      occurredAt: string,
      payload: Record<string, unknown> = {},
    ) => facts.push({
      eventId,
      cursor: facts.length + 1,
      attemptId: latestAttempt.attemptId,
      runtimeRunId,
      sequenceNo: facts.length + 1,
      eventType,
      payload,
      occurredAt,
      receivedAt: occurredAt,
    });
    if (latestAttempt.startedAt) addFact(`attempt-start-${latestAttempt.attemptId}`, 'RUN_STARTED', latestAttempt.startedAt);
    detail.approvals.filter((item) => item.attemptId === latestAttempt.attemptId).forEach((approval) => {
      addFact(`approval-${approval.approvalId}`, 'APPROVAL_REQUIRED', approval.createdAt, { toolName: approval.toolName });
      if (approval.status !== 'PENDING' && approval.decidedAt) {
        addFact(`approval-result-${approval.approvalId}`, 'APPROVAL_RESOLVED', approval.decidedAt, { decision: approval.status });
      }
    });
    detail.artifacts.filter((item) => item.attemptId === latestAttempt.attemptId).forEach((artifact) => {
      addFact(`artifact-${artifact.artifactId}`, 'ARTIFACT_PUBLISHED', artifact.createdAt, { artifactType: artifact.artifactType });
    });
    if (latestAttempt.completedAt) {
      const terminalType = latestAttempt.status === 'SUCCEEDED'
        ? 'RUN_COMPLETED'
        : latestAttempt.status === 'ABORTED' ? 'RUN_ABORTED' : 'RUN_FAILED';
      addFact(`attempt-end-${latestAttempt.attemptId}`, terminalType, latestAttempt.completedAt, { message: latestAttempt.errorMessage });
    }
    relevant = facts;
  }
  const withoutHeartbeats = relevant.filter((event) => event.eventType !== 'RUNTIME_HEARTBEAT');
  const lastHeartbeat = [...relevant].reverse().find((event) => event.eventType === 'RUNTIME_HEARTBEAT');
  return [...withoutHeartbeats, ...(lastHeartbeat ? [lastHeartbeat] : [])]
    .sort((left, right) => Date.parse(right.occurredAt) - Date.parse(left.occurredAt))
    .slice(0, 40);
}

function ArtifactMarkdown({ content }: { content: string }) {
  return (
    <div className="max-w-none break-words text-sm leading-7 text-foreground [&_a]:text-primary [&_blockquote]:border-l-2 [&_blockquote]:border-primary/35 [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:mt-4 [&_h3]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p]:my-2 [&_pre]:my-3 [&_pre]:overflow-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-border/60 [&_pre]:bg-background/70 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{ a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" /> }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

type FilePreviewState = {
  loading: boolean;
  content: string | null;
  url: string | null;
  kind: PreviewKind | null;
  error: string | null;
};

const EMPTY_FILE_PREVIEW: FilePreviewState = {
  loading: false,
  content: null,
  url: null,
  kind: null,
  error: null,
};

async function isPdfBlob(blob: Blob): Promise<boolean> {
  const header = new TextDecoder('latin1').decode(await blob.slice(0, 8).arrayBuffer());
  return header.startsWith('%PDF-');
}

function ArtifactWorkspace({ projectId, artifacts, errorMessage, onFileOpen, acceptanceCriteria }: ArtifactWorkspaceProps) {
  const sorted = useMemo(() => sortArtifactsForDisplay(artifacts), [artifacts]);
  const summary = sorted.find((artifact) => artifact.artifactType === 'SUMMARY') ?? null;
  const errorArtifacts = sorted.filter((artifact) => artifact.artifactType === 'ERROR_REPORT');
  const supporting = sorted.filter((artifact) => artifact.artifactId !== summary?.artifactId && artifact.artifactType !== 'ERROR_REPORT');
  const errorGroups = useMemo(() => groupErrorArtifacts(errorArtifacts), [errorArtifacts]);
  const actionableErrors = errorGroups.filter((group) => group.category === 'actionable');
  const runtimeDiagnostics = errorGroups.filter((group) => group.category === 'runtime-diagnostic');
  const diagnosticCount = runtimeDiagnostics.reduce((total, group) => total + group.artifacts.length, 0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<'preview' | 'review'>('preview');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [filePreview, setFilePreview] = useState<FilePreviewState>(EMPTY_FILE_PREVIEW);
  const [actionNotice, setActionNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const selected = sorted.find((artifact) => artifact.artifactId === selectedId) ?? null;
  const selectedPath = selected ? artifactPath(selected) : null;

  useEffect(() => {
    if (selectedId && !sorted.some((artifact) => artifact.artifactId === selectedId)) setSelectedId(null);
  }, [selectedId, sorted]);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFilePreview(EMPTY_FILE_PREVIEW);
    if (!selectedPath || view !== 'preview') return () => { active = false; };
    const kind = getPreviewKind(selectedPath);
    setFilePreview({ ...EMPTY_FILE_PREVIEW, loading: true, kind });
    void (async () => {
      try {
        if (kind) {
          const response = await api.readFileBlob(projectId, selectedPath);
          if (!response.ok) throw new Error(`无法读取媒体文件（${response.status}）`);
          const sourceBlob = await response.blob();
          if (kind === 'pdf' && !(await isPdfBlob(sourceBlob))) throw new Error('文件内容不是有效的 PDF');
          const fallbackMime = getPreviewMimeType(selectedPath);
          const blob = fallbackMime && (!sourceBlob.type || sourceBlob.type === 'application/octet-stream')
            ? new Blob([sourceBlob], { type: fallbackMime })
            : sourceBlob;
          objectUrl = URL.createObjectURL(blob);
          if (!active) {
            URL.revokeObjectURL(objectUrl);
            objectUrl = null;
            return;
          }
          setFilePreview({ loading: false, content: null, url: objectUrl, kind, error: null });
          return;
        }
        const response = await api.readFile(projectId, selectedPath);
        if (!response.ok) throw new Error(`无法读取文件（${response.status}）`);
        const body = await response.json() as { content?: unknown };
        if (!active) return;
        setFilePreview({
          loading: false,
          content: typeof body.content === 'string' ? body.content : null,
          url: null,
          kind: null,
          error: typeof body.content === 'string' ? null : '文件没有可预览的文本内容',
        });
      } catch (error: unknown) {
        if (!active) return;
        setFilePreview({ ...EMPTY_FILE_PREVIEW, error: error instanceof Error ? error.message : '文件预览失败' });
      }
    })();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [projectId, selectedPath, view]);

  useEffect(() => {
    if (!selectedId) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedId(null);
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = [...dialogRef.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleDialogKeys);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener('keydown', handleDialogKeys);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus({ preventScroll: true });
    };
  }, [selectedId]);

  useEffect(() => () => {
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
  }, []);

  const showActionNotice = (tone: 'success' | 'error', text: string) => {
    setActionNotice({ tone, text });
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setActionNotice(null), 2_600);
  };

  const selectArtifact = (artifact: TaskCenter2DetailArtifact, nextView: 'preview' | 'review', trigger: HTMLElement) => {
    returnFocusRef.current = trigger;
    setSelectedId(artifact.artifactId);
    setView(nextView);
  };

  const copyArtifact = async (artifact: TaskCenter2DetailArtifact) => {
    const copied = await copyTextToClipboard(artifactContent(artifact));
    if (!copied) {
      showActionNotice('error', '复制失败。浏览器没有提供剪贴板权限，请在预览中手动选择内容。');
      return;
    }
    setCopiedId(artifact.artifactId);
    showActionNotice('success', '产物内容已复制到剪贴板。');
    window.setTimeout(() => setCopiedId((current) => current === artifact.artifactId ? null : current), 1_600);
  };

  const locateArtifact = async (path: string) => {
    if (!onFileOpen) return;
    try {
      await onFileOpen(path);
      showActionNotice('success', `已在编辑器中定位：${path}`);
    } catch {
      showActionNotice('error', `无法定位文件：${path}`);
    }
  };

  const actionButtons = (artifact: TaskCenter2DetailArtifact, prominent = false) => {
    const path = artifactPath(artifact);
    return (
      <div className={cn('flex flex-wrap items-center gap-1.5', prominent && 'justify-end')}>
        <button type="button" onClick={(event) => selectArtifact(artifact, 'preview', event.currentTarget)} className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted/50 hover:text-foreground">
          <Eye className="h-3.5 w-3.5" />预览
        </button>
        <button type="button" onClick={(event) => selectArtifact(artifact, 'review', event.currentTarget)} className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted/50 hover:text-foreground">
          <SearchCheck className="h-3.5 w-3.5" />审查
        </button>
        <button type="button" disabled={!artifactContent(artifact)} onClick={() => { void copyArtifact(artifact); }} className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted/50 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40">
          {copiedId === artifact.artifactId ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Clipboard className="h-3.5 w-3.5" />}
          {copiedId === artifact.artifactId ? '已复制' : '复制'}
        </button>
        <button type="button" disabled={!path || !onFileOpen} title={path ?? 'Runtime 未提供可定位的项目文件路径'} onClick={() => path && void locateArtifact(path)} className="inline-flex items-center gap-1 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted/50 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40">
          <FolderOpen className="h-3.5 w-3.5" />定位文件
        </button>
      </div>
    );
  };

  return (
    <div id="task-center-2-results" className="mt-5 scroll-mt-24 border-t border-border/60 pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-foreground">产物与结果</h3>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">总结优先展示；其余证据可预览、审查、复制，并在 Runtime 提供路径时定位到项目文件。</p>
        </div>
        <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium text-muted-foreground">{sorted.length} 项真实产物</span>
      </div>

      {actionNotice && (
        <div role="status" className={cn('mt-3 rounded-xl border px-3 py-2 text-xs', actionNotice.tone === 'success' ? 'border-emerald-500/25 bg-emerald-500/[0.06] text-emerald-600 dark:text-emerald-400' : 'border-destructive/25 bg-destructive/[0.06] text-destructive')}>
          {actionNotice.text}
        </div>
      )}

      {errorMessage && (
        <div className="mt-3 rounded-xl border border-destructive/25 bg-destructive/[0.06] p-3 text-xs leading-5 text-destructive">{errorMessage}</div>
      )}

      {summary && (
        <article className="mt-4 overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] via-background/55 to-background/35 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-primary/15 px-5 py-4 sm:px-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary"><Maximize2 className="h-4 w-4" />执行总结</div>
              <div className="mt-1 text-[11px] text-muted-foreground">{formatTime(summary.createdAt)} · {summary.producer}</div>
            </div>
            {actionButtons(summary, true)}
          </div>
          <div className="min-h-40 px-5 py-5 sm:px-6 sm:py-6">
            {artifactContent(summary)
              ? <ArtifactMarkdown content={artifactContent(summary)} />
              : <p className="text-sm text-muted-foreground">Runtime 已记录总结，但没有可显示的文字内容。</p>}
          </div>
        </article>
      )}

      {supporting.length > 0 && (
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {supporting.map((artifact) => {
            const path = artifactPath(artifact);
            return (
              <article key={artifact.artifactId} className={cn('rounded-xl border bg-background/45 p-4 transition', selectedId === artifact.artifactId ? 'border-primary/40 shadow-sm' : 'border-border/60')}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-foreground">{artifactLabel(artifact.artifactType)}</div>
                    <div className="mt-1 truncate text-[10px] text-muted-foreground">{path ?? artifact.producer} · {formatTime(artifact.createdAt)}</div>
                  </div>
                  <Code2 className="h-4 w-4 flex-none text-muted-foreground" />
                </div>
                <p className="mt-3 line-clamp-4 whitespace-pre-wrap break-words text-[11px] leading-5 text-muted-foreground">{artifactContent(artifact) || 'Runtime 已记录该产物，但没有可显示的文字内容。'}</p>
                <div className="mt-3 border-t border-border/50 pt-3">{actionButtons(artifact)}</div>
              </article>
            );
          })}
        </div>
      )}

      {actionableErrors.length > 0 && (
        <section className="mt-4 rounded-xl border border-destructive/25 bg-destructive/[0.035] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-destructive"><AlertTriangle className="h-4 w-4" />需要处理的运行问题 · {actionableErrors.length} 类</div>
          <div className="mt-3 space-y-2">
            {actionableErrors.map((group) => (
              <div key={group.key} className="flex flex-wrap items-start gap-3 rounded-lg border border-border/60 bg-background/55 p-3">
                <p className="line-clamp-3 min-w-[240px] flex-1 whitespace-pre-wrap text-[11px] leading-5 text-foreground">{group.message}</p>
                {group.artifacts.length > 1 && <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">重复 {group.artifacts.length} 次</span>}
                {actionButtons(group.representative)}
              </div>
            ))}
          </div>
        </section>
      )}

      {runtimeDiagnostics.length > 0 && (
        <details className="mt-4 rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
            已归并 {diagnosticCount} 条运行环境诊断（{runtimeDiagnostics.length} 类），默认不占用结果区
          </summary>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">这些记录主要来自审批超时、受限命令组合或预览环境差异。原始事实仍保留，展开后可逐类查看。</p>
          <div className="mt-3 space-y-2">
            {runtimeDiagnostics.map((group) => (
              <div key={group.key} className="flex flex-wrap items-start gap-3 rounded-lg border border-border/50 bg-background/45 p-3">
                <p className="line-clamp-2 min-w-[240px] flex-1 whitespace-pre-wrap text-[11px] leading-5 text-muted-foreground">{group.message}</p>
                <span className="rounded-full bg-muted px-2 py-1 text-[10px] text-muted-foreground">{group.artifacts.length} 条</span>
                {actionButtons(group.representative)}
              </div>
            ))}
          </div>
        </details>
      )}

      {selected && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="task-center-2-artifact-view-title" aria-describedby="task-center-2-artifact-view-description">
          <button type="button" tabIndex={-1} className="absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm" onClick={() => setSelectedId(null)} aria-label="关闭产物查看" />
          <section ref={dialogRef} tabIndex={-1} className="relative z-10 flex max-h-[calc(100vh-1.5rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border/80 bg-background shadow-2xl outline-none sm:max-h-[calc(100vh-3rem)]">
          <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-card/90 px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-primary/10 text-primary">{view === 'preview' ? <Eye className="h-4 w-4" /> : <SearchCheck className="h-4 w-4" />}</span>
              <div className="min-w-0">
                <div id="task-center-2-artifact-view-title" className="truncate text-sm font-semibold text-foreground">{view === 'preview' ? '内容预览' : '证据审查'} · {artifactLabel(selected.artifactType)}</div>
                <div id="task-center-2-artifact-view-description" className="truncate text-[10px] text-muted-foreground">{selectedPath ?? selected.artifactId}</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden text-[10px] text-muted-foreground sm:inline">Esc 关闭</span>
              <button ref={closeButtonRef} type="button" onClick={() => setSelectedId(null)} className="rounded-lg border border-border/60 p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground" aria-label="关闭产物查看"><X className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {view === 'review' ? (
            <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
              <pre className="max-h-[520px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border/60 bg-card/60 p-4 text-xs leading-6 text-foreground">{artifactContent(selected) || '无文本内容'}</pre>
              <div className="space-y-4">
                <section className="rounded-xl border border-primary/20 bg-primary/[0.045] p-4">
                  <h4 className="text-xs font-semibold text-foreground">按当前完成标准核对</h4>
                  <p className="mt-1 text-[10px] leading-4 text-muted-foreground">这里只帮助你逐项对照证据，不会替代 Control Plane 的最终验收决定。</p>
                  {acceptanceCriteria.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {acceptanceCriteria.map((criterion) => <li key={criterion} className="flex gap-2 text-[11px] leading-5 text-foreground"><Circle className="mt-1 h-3 w-3 flex-none text-primary" />{criterion}</li>)}
                    </ul>
                  ) : <p className="mt-3 text-[11px] text-muted-foreground">当前步骤没有提供可对照的完成标准。</p>}
                </section>
                <dl className="space-y-3 rounded-xl border border-border/60 bg-card/45 p-4 text-xs">
                {[
                  ['类型', artifactLabel(selected.artifactType)],
                  ['来源', selected.producer],
                  ['文件', selectedPath ?? '未提供'],
                  ['格式', selected.mimeType ?? 'text/plain'],
                  ['大小', formatBytes(selected.sizeBytes) ?? '未知'],
                  ['哈希', selected.hash ?? '未提供'],
                  ['记录时间', new Date(selected.createdAt).toLocaleString()],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</dt>
                    <dd className="mt-1 break-all leading-5 text-foreground">{value}</dd>
                  </div>
                ))}
                {Object.keys(selected.metadata).length > 0 && (
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Runtime metadata</dt>
                    <dd><pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-background/70 p-2 text-[10px] leading-4 text-muted-foreground">{JSON.stringify(selected.metadata, null, 2)}</pre></dd>
                  </div>
                )}
                </dl>
              </div>
            </div>
            ) : (
            <div className="min-h-52 p-4 sm:p-5">
              {filePreview.loading ? (
                <div className="flex min-h-44 items-center justify-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />正在读取项目文件…</div>
              ) : filePreview.url && filePreview.kind === 'image' ? (
                <div className="flex min-h-[360px] items-center justify-center rounded-xl border border-border/60 bg-black/20 p-3"><img src={filePreview.url} alt={selectedPath ?? '产物图片'} className="max-h-[68vh] max-w-full object-contain" /></div>
              ) : filePreview.url && filePreview.kind === 'pdf' ? (
                <iframe title={`${selectedPath ?? 'PDF'} 预览`} src={filePreview.url} className="h-[620px] w-full rounded-xl border border-border bg-white" />
              ) : filePreview.url && filePreview.kind === 'video' ? (
                <div className="flex min-h-[360px] items-center justify-center rounded-xl border border-border/60 bg-black p-3"><video src={filePreview.url} controls className="max-h-[68vh] max-w-full" /></div>
              ) : filePreview.url && filePreview.kind === 'audio' ? (
                <div className="flex min-h-44 items-center justify-center rounded-xl border border-border/60 bg-card/60 p-6"><audio src={filePreview.url} controls className="w-full max-w-2xl" /></div>
              ) : selectedPath && filePreview.content !== null && /\.html?$/i.test(selectedPath) ? (
                <iframe title={`${selectedPath} 预览`} sandbox="" srcDoc={filePreview.content} className="h-[520px] w-full rounded-xl border border-border bg-white" />
              ) : selectedPath && filePreview.content !== null && /\.(md|mdx)$/i.test(selectedPath) ? (
                <div className="max-h-[560px] overflow-auto rounded-xl border border-border/60 bg-card/60 p-5"><ArtifactMarkdown content={filePreview.content} /></div>
              ) : selectedPath && filePreview.content !== null ? (
                <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border/60 bg-card/60 p-4 text-xs leading-6 text-foreground">{filePreview.content}</pre>
              ) : artifactContent(selected) ? (
                selected.artifactType === 'SUMMARY'
                  ? <ArtifactMarkdown content={artifactContent(selected)} />
                  : <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-border/60 bg-card/60 p-4 text-xs leading-6 text-foreground">{artifactContent(selected)}</pre>
              ) : (
                <div className="flex min-h-44 items-center justify-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">{filePreview.error ?? '没有可预览的文本内容'}</div>
              )}
              {filePreview.error && artifactContent(selected) && <p className="mt-2 text-[10px] text-amber-500">文件读取失败，当前显示 Runtime 已记录的产物内容：{filePreview.error}</p>}
            </div>
            )}
          </div>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}

export function ExecutionFocusBar({ workOrder, state, live, onOpen }: ExecutionFocusBarProps) {
  const latestAttempt = state.detail?.attempts[0] ?? null;
  const timeline = useMemo(() => buildTimeline(state, latestAttempt), [latestAttempt, state]);
  const latestMeaningful = timeline.find((event) => event.eventType !== 'RUNTIME_HEARTBEAT') ?? timeline[0] ?? null;
  const status = latestAttempt?.status ?? workOrder.status;
  const waiting = status === 'WAITING_APPROVAL' || latestMeaningful?.eventType === 'APPROVAL_REQUIRED';
  const EventIcon = latestMeaningful ? eventIcon(latestMeaningful.eventType) : Activity;

  return (
    <div className="sticky top-0 z-30 -mx-1 rounded-2xl border border-border/80 bg-background/95 p-2 shadow-lg shadow-background/40 backdrop-blur-xl">
      <button type="button" onClick={onOpen} className="grid w-full grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-muted/45">
        <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl border', latestMeaningful ? eventTone(latestMeaningful.eventType) : 'border-primary/20 bg-primary/[0.06] text-primary')}>
          <EventIcon className={cn('h-4 w-4', live && !waiting && 'animate-pulse')} />
        </span>
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">最新进度</span>
            <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', waiting ? 'bg-amber-500/10 text-amber-500' : live ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted text-muted-foreground')}>
              {waiting ? '需要你确认' : live ? '实时更新' : executionStatus(status)}
            </span>
            <span className="text-[10px] tabular-nums text-muted-foreground">{formatTime(latestMeaningful?.occurredAt ?? latestAttempt?.lastHeartbeatAt)}</span>
          </span>
          <span className="mt-0.5 block truncate text-sm font-semibold text-foreground">{latestMeaningful ? EVENT_LABELS[latestMeaningful.eventType] : executionStatus(status)}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{latestMeaningful ? eventDescription(latestMeaningful) : '正在等待 Runtime 返回下一条执行事实'}</span>
        </span>
        <span className="hidden items-center gap-1.5 rounded-lg border border-border/60 px-3 py-2 text-[11px] font-medium text-muted-foreground sm:inline-flex">查看过程<ChevronRight className="h-3.5 w-3.5" /></span>
      </button>
    </div>
  );
}

export default function ExecutionConsole({ projectId, workOrder, state, live, onFileOpen, openRequestNonce = 0, acceptanceCriteria = [] }: ExecutionConsoleProps) {
  const [expanded, setExpanded] = useState(true);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const detail = state.detail;
  const latestAttempt = detail?.attempts[0] ?? null;
  const status = latestAttempt?.status ?? workOrder.status;
  const timeline = useMemo(() => buildTimeline(state, latestAttempt), [latestAttempt, state]);
  const visibleTimeline = showAllEvents ? timeline : timeline.slice(0, 6);
  const attemptArtifacts = detail?.artifacts.filter((artifact) => !latestAttempt || artifact.attemptId === latestAttempt.attemptId) ?? [];

  useEffect(() => {
    if (openRequestNonce > 0) setExpanded(true);
  }, [openRequestNonce]);

  return (
    <section id="task-center-2-execution-console" className="scroll-mt-24 overflow-hidden rounded-2xl border border-border/70 bg-card/80 shadow-sm">
      <button type="button" className="flex w-full items-start justify-between gap-4 border-b border-border/60 px-5 py-4 text-left sm:px-6" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <TerminalSquare className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">实时执行台</h2>
            {latestAttempt?.attemptNumber ? <span className="rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">第 {latestAttempt.attemptNumber} 轮</span> : null}
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold', live ? 'bg-emerald-500/10 text-emerald-500' : 'bg-muted text-muted-foreground')}>
              <span className={cn('h-1.5 w-1.5 rounded-full', live ? 'animate-pulse bg-emerald-500' : 'bg-muted-foreground')} />
              {live ? '实时更新' : executionStatus(status)}
            </span>
          </div>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">最新事件置顶；完整记录、工具调用、权限请求、产物和结果均来自 Runtime 与 Control Plane。</p>
        </div>
        {expanded ? <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
      </button>

      {expanded && (
        <div className="p-5 sm:p-6">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['当前轮次 / 状态', `第 ${latestAttempt?.attemptNumber ?? 1} 轮 · ${executionStatus(status)}`],
              ['Agent / 模型', `${latestAttempt?.executor ?? '等待分派'}${latestAttempt?.modelAlias ? ` · ${latestAttempt.modelAlias}` : ''}`],
              ['授权规则', latestAttempt?.approvalMode ?? '等待载入'],
              ['最近心跳', formatTime(latestAttempt?.lastHeartbeatAt)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-border/60 bg-background/45 p-3">
                <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
                <div className="mt-1 truncate text-sm font-semibold text-foreground">{value}</div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">执行动态</h3>
              <p className="mt-0.5 text-[11px] text-muted-foreground">最新在前，默认显示关键的最近 6 条；心跳只保留最新一条。</p>
            </div>
            <button type="button" onClick={() => { void state.refresh(); }} disabled={state.refreshing || state.loading} className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition hover:bg-muted/50 hover:text-foreground disabled:cursor-wait disabled:opacity-50">
              <RefreshCw className={cn('h-3 w-3', (state.refreshing || state.loading) && 'animate-spin')} />{state.refreshing || state.loading ? '刷新中' : '刷新'}
            </button>
          </div>

          {state.error && <div className="mt-3 flex gap-2 rounded-xl border border-destructive/25 bg-destructive/[0.06] p-3 text-xs leading-5 text-destructive"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{state.error}</div>}

          {state.loading && !detail ? (
            <div className="mt-4 flex items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 py-10 text-sm text-muted-foreground"><LoaderCircle className="h-4 w-4 animate-spin" />正在连接执行事实流…</div>
          ) : timeline.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-border/70 px-4 py-8 text-center"><Clock3 className="mx-auto h-5 w-5 text-muted-foreground" /><p className="mt-2 text-sm font-medium text-foreground">已建立任务，等待 Runtime 返回第一条动态</p><p className="mt-1 text-xs text-muted-foreground">页面会自动更新，不需要反复点击刷新。</p></div>
          ) : (
            <div className="mt-4 space-y-2">
              {visibleTimeline.map((event, index) => {
                const EventIcon = eventIcon(event.eventType);
                return (
                  <div key={event.eventId} className={cn('grid grid-cols-[32px_minmax(0,1fr)_72px] items-start gap-3 rounded-xl border p-3', index === 0 ? 'border-primary/30 bg-primary/[0.055]' : 'border-border/55 bg-background/40')}>
                    <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg border', eventTone(event.eventType))}><EventIcon className="h-4 w-4" /></div>
                    <div className="min-w-0"><div className="flex items-center gap-2 text-xs font-semibold text-foreground">{EVENT_LABELS[event.eventType]}{index === 0 && <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[9px] text-primary">最新</span>}</div><p className="mt-1 break-words text-[11px] leading-5 text-muted-foreground">{eventDescription(event)}</p></div>
                    <time className="pt-0.5 text-right text-[10px] tabular-nums text-muted-foreground">{formatTime(event.occurredAt)}</time>
                  </div>
                );
              })}
              {timeline.length > 6 && <button type="button" onClick={() => setShowAllEvents((value) => !value)} className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-border/70 py-2.5 text-[11px] font-medium text-muted-foreground transition hover:border-primary/30 hover:text-foreground">{showAllEvents ? '收起较早记录' : `查看全部 ${timeline.length} 条记录`}{showAllEvents ? <ChevronDown className="h-3.5 w-3.5 rotate-180" /> : <ChevronDown className="h-3.5 w-3.5" />}</button>}
            </div>
          )}

          {(attemptArtifacts.length > 0 || latestAttempt?.errorMessage) && <ArtifactWorkspace projectId={projectId} artifacts={attemptArtifacts} errorMessage={latestAttempt?.errorMessage} onFileOpen={onFileOpen} acceptanceCriteria={acceptanceCriteria} />}

          {detail?.availability === 'partial' && <p className="mt-4 text-[11px] text-amber-500">部分执行事实暂时不可读取，已保留可用内容并继续自动刷新。</p>}
          {!live && TERMINAL_STATUSES.has(status) && <p className="mt-4 text-[11px] text-muted-foreground">本次运行已结束；以上记录来自 Control Plane 持久化事实。</p>}
        </div>
      )}
    </section>
  );
}
