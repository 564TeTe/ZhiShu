export const MIN_TASK_OBJECTIVE_LENGTH = 2;

export function taskObjectiveProblem(objective: string): string | null {
  const normalized = objective.trim();
  if (!normalized) return '请输入你希望 Agent 完成的目标。';
  if (normalized.length < MIN_TASK_OBJECTIVE_LENGTH) return '目标至少需要 2 个字符。';
  return null;
}
