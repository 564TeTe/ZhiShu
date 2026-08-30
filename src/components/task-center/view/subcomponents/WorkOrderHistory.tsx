import { Bot, CheckCircle2, ChevronDown, FileCheck2, ListPlus, ShieldCheck, XCircle } from 'lucide-react';
import { useState } from 'react';

import { Badge, Button, Input } from '../../../../shared/view/ui';
import type { ExecutionReportView, WorkOrderView } from '../../model/taskCenterModel';
import { artifactTypeLabel, executionStatusLabel, planNodeStateLabel } from '../taskCenterLabels';

type WorkOrderHistoryProps = {
  workOrders: WorkOrderView[];
  isWorking: boolean;
  onVerify: (
    workOrderId: string,
    reportId: string,
    decision: 'PASSED' | 'FAILED',
    reason: string,
  ) => Promise<void>;
  onExtractStateCandidates: (reportId: string) => Promise<void>;
};

function EvidenceItems({ items, empty }: { items: ExecutionReportView['agentClaims']; empty: string }) {
  if (items.length === 0) return <p className="text-xs text-muted-foreground">{empty}</p>;
  return (
    <div className="space-y-2">
      {items.map((item) => (
        <div key={item.artifactId} className="rounded border bg-background/60 p-2 text-xs">
          <div className="flex flex-wrap items-center gap-1">
            <Badge variant="outline" className="text-[10px]">{artifactTypeLabel(item.artifactType)}</Badge>
          </div>
          <p className="mt-1 max-h-56 overflow-y-auto whitespace-pre-wrap break-words leading-5">{item.content ?? '无文本内容'}</p>
        </div>
      ))}
    </div>
  );
}

function VerificationGate({
  workOrder,
  report,
  isWorking,
  onVerify,
}: {
  workOrder: WorkOrderView;
  report: ExecutionReportView;
  isWorking: boolean;
  onVerify: WorkOrderHistoryProps['onVerify'];
}) {
  const [reason, setReason] = useState('');
  if (report.verificationId) {
    return (
      <div className="space-y-2 text-xs">
        <Badge variant={report.decision === 'PASSED' ? 'default' : 'destructive'}>
          {report.decision === 'PASSED' ? <CheckCircle2 className="mr-1 h-3 w-3" /> : <XCircle className="mr-1 h-3 w-3" />}
          {report.decision === 'PASSED' ? '执行证据检查通过' : '执行证据检查未通过'}
        </Badge>
        <p>{report.reason}</p>
        <p className="text-muted-foreground">
          {report.verifiedBy} · {report.verifiedAt ? new Date(report.verifiedAt).toLocaleString() : '—'}
        </p>
        {report.brainSummary && (
          <div className="rounded border border-primary/20 bg-primary/5 p-2">
            <p className="mb-1 font-medium">后续建议</p>
            <p className="whitespace-pre-wrap">{report.brainSummary}</p>
          </div>
        )}
      </div>
    );
  }
  if (report.attemptStatus !== 'SUCCEEDED' || workOrder.status !== 'AWAITING_VERIFICATION') {
    return <p className="text-xs text-muted-foreground">Agent 执行完成且系统收到结果后，才能检查执行证据。</p>;
  }
  const hasSystemEvidence = report.systemEvidence.length > 0;
  return (
    <div className="space-y-2">
      <Input
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        placeholder="填写检查依据或退回原因"
        aria-label="执行证据检查说明"
      />
      {!hasSystemEvidence && (
        <p className="text-xs text-destructive">缺少测试或系统检查记录，不能仅根据 Agent 的说明接受结果。</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={isWorking || !reason.trim() || !hasSystemEvidence}
          onClick={() => void onVerify(workOrder.workOrderId, report.reportId, 'PASSED', reason.trim())}
        >
          <ShieldCheck className="mr-1 h-3.5 w-3.5" />检查通过
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={isWorking || !reason.trim()}
          onClick={() => void onVerify(workOrder.workOrderId, report.reportId, 'FAILED', reason.trim())}
        >
          <XCircle className="mr-1 h-3.5 w-3.5" />退回修改
        </Button>
      </div>
    </div>
  );
}

export function WorkOrderHistory({
  workOrders,
  isWorking,
  onVerify,
  onExtractStateCandidates,
}: WorkOrderHistoryProps) {
  if (workOrders.length === 0) {
    return <p className="mt-2 text-xs text-muted-foreground">尚无执行记录。</p>;
  }
  return (
    <div className="mt-3 space-y-2">
      {workOrders.map((workOrder) => (
        <section key={workOrder.workOrderId} className="border bg-background/50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">{workOrder.title || '本次执行'}</span>
            <Badge variant="secondary">{planNodeStateLabel(workOrder.status)}</Badge>
          </div>
          <div className="mt-3 space-y-3">
            {workOrder.statusReason && <p className="text-xs text-destructive">{workOrder.statusReason}</p>}
            {workOrder.reports.length === 0 ? (
              <p className="text-xs text-muted-foreground">执行报告尚未生成，可在任务详情中查看本次执行进度。</p>
            ) : workOrder.reports.map((report) => (
              <div key={report.reportId} className="rounded-md border p-3">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium">执行结果</span>
                  <Badge variant="outline">{executionStatusLabel(report.attemptStatus)}</Badge>
                </div>
                <div className="grid gap-3 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.85fr)]">
                  <section className="min-w-0 rounded-md bg-muted/30 p-3">
                    <h4 className="mb-2 flex items-center gap-1 text-xs font-semibold">
                      <Bot className="h-3.5 w-3.5" />改动说明
                    </h4>
                      <EvidenceItems items={report.agentClaims} empty="Agent 未提交改动说明。" />
                  </section>
                  <div className="grid min-w-0 gap-3">
                    <section className="min-w-0 rounded-md bg-muted/30 p-3">
                      <h4 className="mb-2 flex items-center gap-1 text-xs font-semibold">
                        <FileCheck2 className="h-3.5 w-3.5" />测试与系统检查
                      </h4>
                      <EvidenceItems items={report.systemEvidence} empty="尚无测试或系统检查记录。" />
                    </section>
                    <section className="min-w-0 rounded-md bg-muted/30 p-3">
                      <h4 className="mb-2 flex items-center gap-1 text-xs font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5" />执行证据检查
                      </h4>
                      <VerificationGate
                        workOrder={workOrder}
                        report={report}
                        isWorking={isWorking}
                        onVerify={onVerify}
                      />
                    </section>
                  </div>
                </div>
                <details className="group mt-3 border-t border-border/60 pt-2">
                  <summary className="flex cursor-pointer list-none items-center gap-2 text-[11px] text-muted-foreground hover:text-foreground">
                    <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
                    该结果的技术详情
                  </summary>
                  <div className="mt-2 space-y-1 break-all font-mono text-[10px] text-muted-foreground">
                    <p>工作单：{workOrder.workOrderId}</p>
                    <p>任务：{workOrder.taskId}</p>
                    <p>执行记录：{report.attemptId}</p>
                    <p>结果报告：{report.reportId}</p>
                    <p>方案版本：{workOrder.versionNumber}</p>
                    <p>上下文版本：{String(workOrder.contextVersion.workOrderContextVersion ?? '1.0')}</p>
                    <p>事件数：{workOrder.events.length}</p>
                  </div>
                  {report.decision === 'PASSED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-3"
                      disabled={isWorking}
                      onClick={() => void onExtractStateCandidates(report.reportId)}
                    >
                      <ListPlus className="mr-1 h-3.5 w-3.5" />提取项目资料候选内容
                    </Button>
                  )}
                </details>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
