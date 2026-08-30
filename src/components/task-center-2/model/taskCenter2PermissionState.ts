import type { TaskCenter2AccessMode } from './taskCenter2Model';

export const TASK_CENTER_2_CAPABILITY_LABELS: Record<string, string> = {
  READ_FILE: '读取文件',
  SEARCH_CODE: '搜索代码',
  WRITE_FILE: '修改文件',
  TEST: '运行测试',
  SHELL: '执行命令',
  GIT: '使用 Git',
};

const ACCESS_CAPABILITIES: Record<TaskCenter2AccessMode, Set<string>> = {
  READ_ONLY: new Set(['READ_FILE', 'SEARCH_CODE']),
  STANDARD: new Set(['READ_FILE', 'WRITE_FILE', 'SEARCH_CODE', 'TEST']),
  FULL: new Set(['READ_FILE', 'WRITE_FILE', 'SEARCH_CODE', 'TEST', 'SHELL', 'GIT']),
};

export function missingCapabilities(
  accessMode: TaskCenter2AccessMode,
  requiredCapabilities: string[],
): string[] {
  return requiredCapabilities.filter((capability) => !ACCESS_CAPABILITIES[accessMode].has(capability));
}

export function recommendedAccessMode(requiredCapabilities: string[]): TaskCenter2AccessMode {
  if (requiredCapabilities.some((capability) => capability === 'SHELL' || capability === 'GIT')) return 'FULL';
  if (requiredCapabilities.some((capability) => capability === 'WRITE_FILE' || capability === 'TEST')) return 'STANDARD';
  return 'READ_ONLY';
}

export function accessModeSupports(
  accessMode: TaskCenter2AccessMode,
  requiredCapabilities: string[],
): boolean {
  return missingCapabilities(accessMode, requiredCapabilities).length === 0;
}

export function capabilityLabel(capability: string): string {
  return TASK_CENTER_2_CAPABILITY_LABELS[capability] ?? capability;
}
