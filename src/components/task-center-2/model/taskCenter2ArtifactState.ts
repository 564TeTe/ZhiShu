import type {
  TaskCenter2ApprovalMode,
  TaskCenter2AccessMode,
  TaskCenter2DetailArtifact,
  TaskCenter2ExecutionPreferences,
} from './taskCenter2Model';

export type TaskCenter2ExecutionPreset = 'CAREFUL' | 'BALANCED' | 'TRUSTED' | 'CUSTOM';

export type TaskCenter2ErrorArtifactGroup = {
  key: string;
  category: 'actionable' | 'runtime-diagnostic';
  message: string;
  representative: TaskCenter2DetailArtifact;
  artifacts: TaskCenter2DetailArtifact[];
};

const ARTIFACT_PRIORITY: Record<string, number> = {
  SUMMARY: 0,
  ERROR_REPORT: 1,
  FILE_CHANGE: 2,
  GIT_DIFF: 3,
  TEST_REPORT: 4,
};

const ARTIFACT_LABELS: Record<string, string> = {
  SUMMARY: '执行总结',
  ERROR_REPORT: '错误报告',
  FILE_CHANGE: '文件改动',
  GIT_DIFF: 'Git 差异',
  TEST_REPORT: '测试报告',
};

const PRESET_VALUES: Record<Exclude<TaskCenter2ExecutionPreset, 'CUSTOM'>, {
  accessMode: TaskCenter2AccessMode;
  approvalMode: TaskCenter2ApprovalMode;
}> = {
  CAREFUL: { accessMode: 'READ_ONLY', approvalMode: 'MANUAL' },
  BALANCED: { accessMode: 'STANDARD', approvalMode: 'AUTO_SAFE' },
  TRUSTED: { accessMode: 'FULL', approvalMode: 'AUTO_TRUSTED' },
};

export function executionPreset(
  preferences: Pick<TaskCenter2ExecutionPreferences, 'accessMode' | 'approvalMode'>,
): TaskCenter2ExecutionPreset {
  const match = Object.entries(PRESET_VALUES).find(([, value]) => (
    value.accessMode === preferences.accessMode && value.approvalMode === preferences.approvalMode
  ));
  return (match?.[0] as TaskCenter2ExecutionPreset | undefined) ?? 'CUSTOM';
}

export function executionPresetPatch(
  preset: Exclude<TaskCenter2ExecutionPreset, 'CUSTOM'>,
): Pick<TaskCenter2ExecutionPreferences, 'accessMode' | 'approvalMode'> {
  return PRESET_VALUES[preset];
}

export function artifactLabel(artifactType: string): string {
  return ARTIFACT_LABELS[artifactType] ?? artifactType.replace(/_/g, ' ');
}

export function artifactPath(artifact: TaskCenter2DetailArtifact): string | null {
  const candidates = [
    artifact.metadata.path,
    artifact.metadata.filePath,
    artifact.metadata.relativePath,
  ];
  const path = candidates.find((value) => typeof value === 'string' && value.trim());
  return typeof path === 'string' ? path.trim() : null;
}

export function artifactContent(artifact: TaskCenter2DetailArtifact): string {
  const content = artifact.contentPlain?.trim();
  if (!content) return '';
  if (!(content.startsWith('{') || content.startsWith('['))) return content;
  try {
    return JSON.stringify(JSON.parse(content), null, 2);
  } catch {
    return content;
  }
}

export function sortArtifactsForDisplay(
  artifacts: TaskCenter2DetailArtifact[],
): TaskCenter2DetailArtifact[] {
  return [...artifacts].sort((left, right) => {
    const priority = (ARTIFACT_PRIORITY[left.artifactType] ?? 50)
      - (ARTIFACT_PRIORITY[right.artifactType] ?? 50);
    if (priority !== 0) return priority;
    return Date.parse(right.createdAt) - Date.parse(left.createdAt);
  });
}

const RUNTIME_DIAGNOSTIC_PATTERNS = [
  /approval timed out and was denied by default/i,
  /shell composition is not eligible for approval/i,
  /err_vm_dynamic_import_callback_missing/i,
  /dynamic import callback was not specified/i,
  /referenceerror:\s*require is not defined/i,
  /browserbackend\.calltool.*err_connection_refused/i,
  /access to ["']?file:["']? protocol is blocked/i,
];

function errorSignature(content: string): string {
  return content
    .toLowerCase()
    .replace(/\b\d{1,2}:\d{2}:\d{2}\b/g, '<time>')
    .replace(/https?:\/\/localhost:\d+/g, 'http://localhost:<port>')
    .replace(/file:\/\/\/?[^\s"']+/g, 'file://<path>')
    .replace(/[a-f0-9]{8}-[a-f0-9-]{27,}/g, '<id>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function groupErrorArtifacts(
  artifacts: TaskCenter2DetailArtifact[],
): TaskCenter2ErrorArtifactGroup[] {
  const groups = new Map<string, TaskCenter2ErrorArtifactGroup>();
  const newestFirst = [...artifacts].sort(
    (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
  );

  for (const artifact of newestFirst) {
    const message = artifactContent(artifact) || 'Runtime 记录了一条没有文字详情的错误。';
    const key = errorSignature(message) || artifact.artifactId;
    const existing = groups.get(key);
    if (existing) {
      existing.artifacts.push(artifact);
      continue;
    }
    groups.set(key, {
      key,
      category: RUNTIME_DIAGNOSTIC_PATTERNS.some((pattern) => pattern.test(message))
        ? 'runtime-diagnostic'
        : 'actionable',
      message,
      representative: artifact,
      artifacts: [artifact],
    });
  }

  return [...groups.values()];
}
