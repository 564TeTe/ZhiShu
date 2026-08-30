import type { TaskCenter2ApprovalMode } from './taskCenter2Model';

export type TaskCenter2ApprovalSaveJob = {
  mode: TaskCenter2ApprovalMode;
  clientRequestId: string;
  baseRevision?: number;
  conflict?: boolean;
};

export function createTaskCenter2ApprovalSaveJob(
  mode: TaskCenter2ApprovalMode,
  clientRequestId: string,
): TaskCenter2ApprovalSaveJob {
  return { mode, clientRequestId };
}

export function resolveTaskCenter2ApprovalSaveRevision(
  job: TaskCenter2ApprovalSaveJob,
  currentRevision: number,
): number {
  if (job.baseRevision !== undefined) return job.baseRevision;
  job.baseRevision = currentRevision;
  return currentRevision;
}

export function retryTaskCenter2ApprovalSaveJob(
  failed: TaskCenter2ApprovalSaveJob,
  nextClientRequestId: string,
): TaskCenter2ApprovalSaveJob {
  if (!failed.conflict) return failed;
  return createTaskCenter2ApprovalSaveJob(failed.mode, nextClientRequestId);
}
