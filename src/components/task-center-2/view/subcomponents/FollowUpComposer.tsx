import { ArrowRight, LoaderCircle, MessageSquarePlus, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '../../../../shared/view/ui';
import type { TaskCenter2Task } from '../../model/taskCenter2Model';

type FollowUpComposerProps = {
  task: TaskCenter2Task;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (feedback: string, requestedAcceptance: string) => Promise<boolean>;
};

export default function FollowUpComposer({ task, busy, onCancel, onSubmit }: FollowUpComposerProps) {
  const [feedback, setFeedback] = useState('');
  const [acceptance, setAcceptance] = useState('');
  const feedbackRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setFeedback('');
    setAcceptance('');
    window.setTimeout(() => feedbackRef.current?.focus(), 0);
  }, [task.taskId, task.attemptId]);

  const submit = async () => {
    const nextFeedback = feedback.trim();
    const nextAcceptance = acceptance.trim();
    if (!nextFeedback || !nextAcceptance) return;
    await onSubmit(nextFeedback, nextAcceptance);
  };

  const missingInput = !feedback.trim()
    ? '请先填写“这次哪里不对”'
    : !acceptance.trim()
      ? '请再填写“下一轮怎样才算解决”'
      : null;

  const submitWithShortcut = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && !busy && !missingInput) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-primary/25 bg-card/85 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 bg-gradient-to-r from-primary/[0.09] to-transparent p-5 sm:p-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.15em] text-primary">
            <MessageSquarePlus className="h-4 w-4" />继续同一个任务
          </div>
          <h2 className="mt-2 text-xl font-semibold text-foreground">哪里还没解决？</h2>
          <p className="mt-1.5 max-w-3xl text-sm leading-6 text-muted-foreground">
            不会从头丢掉上下文。上一轮执行、文件改动和证据都会保留，Agent 将进入第 {(task.attemptNumber ?? 1) + 1} 轮。
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-lg p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
          aria-label="关闭跟进输入"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-2">
        <label className="block min-w-0">
          <span className="text-sm font-semibold text-foreground">这次哪里不对</span>
          <span className="ml-2 text-xs text-muted-foreground">告诉 Agent 问题和必须保留的部分</span>
          <textarea
            ref={feedbackRef}
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            onKeyDown={submitWithShortcut}
            rows={5}
            maxLength={20_000}
            placeholder="例如：页面虽然生成了，但手机端按钮被遮挡；保留现有颜色和文案，只修布局。"
            className="mt-2 w-full resize-y rounded-xl border border-input bg-background/80 px-4 py-3 text-sm leading-6 text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />
        </label>

        <label className="block min-w-0">
          <span className="text-sm font-semibold text-foreground">下一轮怎样才算解决</span>
          <span className="ml-2 text-xs text-muted-foreground">写成你能直接核对的结果</span>
          <textarea
            value={acceptance}
            onChange={(event) => setAcceptance(event.target.value)}
            onKeyDown={submitWithShortcut}
            rows={5}
            maxLength={20_000}
            placeholder="例如：360px 宽度下所有按钮可见，桌面布局不退化，并且相关测试通过。"
            className="mt-2 w-full resize-y rounded-xl border border-input bg-background/80 px-4 py-3 text-sm leading-6 text-foreground outline-none transition placeholder:text-muted-foreground/65 focus:border-primary/60 focus:ring-4 focus:ring-primary/10"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4 sm:px-6">
        <div className="text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5"><RotateCcw className="h-3.5 w-3.5" />任务不结束，只新增一轮可追溯执行</span>
          <span className="mt-1 block">{missingInput ?? 'Ctrl / ⌘ + Enter 可直接提交'}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>暂不跟进</Button>
          <Button
            type="button"
            className="rounded-xl"
            disabled={busy || Boolean(missingInput)}
            onClick={() => { void submit(); }}
          >
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <MessageSquarePlus className="h-4 w-4" />}
            {busy ? '正在创建下一轮…' : '提交反馈，继续执行'}
            {!busy && <ArrowRight className="h-4 w-4" />}
          </Button>
        </div>
      </div>
    </section>
  );
}
