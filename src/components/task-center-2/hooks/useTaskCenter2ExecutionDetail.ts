import { useCallback, useEffect, useRef, useState } from 'react';

import { fetchTaskCenter2TaskDetail } from '../api/taskCenter2Api';
import type { TaskCenter2TaskDetail } from '../model/taskCenter2Model';

const LIVE_POLL_INTERVAL_MS = 3_000;

export function useTaskCenter2ExecutionDetail(
  projectId: string,
  taskId: string | null,
  live: boolean,
) {
  const [detail, setDetail] = useState<TaskCenter2TaskDetail | null>(null);
  const [loading, setLoading] = useState(Boolean(taskId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const requestInFlight = useRef(false);

  const load = useCallback(async (signal?: AbortSignal, quiet = false) => {
    if (!taskId || requestInFlight.current) return;
    const version = ++requestVersion.current;
    requestInFlight.current = true;
    if (quiet) setRefreshing(true);
    else setLoading(true);
    try {
      const result = await fetchTaskCenter2TaskDetail(projectId, taskId, signal);
      if (signal?.aborted || version !== requestVersion.current) return;
      setDetail(result);
      setError(null);
    } catch (caughtError) {
      if (signal?.aborted || version !== requestVersion.current) return;
      setError(caughtError instanceof Error ? caughtError.message : '执行过程读取失败');
    } finally {
      if (version === requestVersion.current) {
        requestInFlight.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [projectId, taskId]);

  useEffect(() => {
    requestVersion.current += 1;
    requestInFlight.current = false;
    setDetail(null);
    setError(null);
    setLoading(Boolean(taskId));
    if (!taskId) return undefined;

    const controller = new AbortController();
    void load(controller.signal);
    const timer = live
      ? window.setInterval(() => { void load(undefined, true); }, LIVE_POLL_INTERVAL_MS)
      : null;
    return () => {
      controller.abort();
      if (timer !== null) window.clearInterval(timer);
    };
  }, [live, load, taskId]);

  return {
    detail,
    loading,
    refreshing,
    error,
    refresh: () => load(undefined, true),
    pollIntervalMs: live ? LIVE_POLL_INTERVAL_MS : null,
  };
}

export type TaskCenter2ExecutionDetailState = ReturnType<typeof useTaskCenter2ExecutionDetail>;
