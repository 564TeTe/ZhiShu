import type { ProviderModelsDefinition } from '../../../types/app';

export type TaskCenter2Executor = 'claude' | 'codex' | 'opencode';
export type TaskCenter2AccessMode = 'READ_ONLY' | 'STANDARD' | 'FULL';
export type TaskCenter2ApprovalMode = 'MANUAL' | 'AUTO_SAFE' | 'AUTO_TRUSTED';

export type TaskCenter2ApprovalPolicy = {
  projectId: string;
  projectRoot: string;
  mode: TaskCenter2ApprovalMode;
  allowedDirectories: string[];
  trustedCommands: string[][];
  approvalTimeoutSeconds: number;
  revision: number;
  updatedAt: string;
};

export type TaskCenter2ExecutionPreferences = {
  executor: TaskCenter2Executor;
  modelAlias: string;
  accessMode: TaskCenter2AccessMode;
  approvalMode: TaskCenter2ApprovalMode;
};

export type TaskCenter2AgentCatalog = {
  executor: TaskCenter2Executor;
  installed: boolean;
  authenticated: boolean;
  email: string | null;
  models: ProviderModelsDefinition;
  error: string | null;
};

export type TaskCenter2Warning = {
  code: string;
  message: string;
};

export type TaskCenter2Task = {
  taskId: string;
  title: string;
  objective: string;
  status: string;
  attemptStatus: string;
  resolutionStatus: string;
  attemptId: string | null;
  attemptNumber: number | null;
  runtimeHealthStatus: 'NOT_MONITORED' | 'HEALTHY' | 'UNKNOWN' | 'LOST' | 'TERMINATED';
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
};

export type TaskCenter2TaskPage = {
  items: TaskCenter2Task[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type TaskCenter2Attempt = {
  attemptId: string;
  attemptNumber: number;
  runtimeRunId: string | null;
  status: string;
  runtimeHealthStatus: 'NOT_MONITORED' | 'HEALTHY' | 'UNKNOWN' | 'LOST' | 'TERMINATED';
  lastHeartbeatAt: string | null;
  executor: string | null;
  modelAlias: string | null;
  approvalMode: string | null;
  requestedApprovalMode: string | null;
  startedAt: string | null;
  completedAt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  followUpId: string | null;
  parentAttemptId: string | null;
  followUpFeedback: string | null;
  requestedAcceptance: string | null;
  acceptanceDecision: string | null;
  acceptanceReason: string | null;
  acceptanceAt: string | null;
  createdAt: string;
};

export type TaskCenter2DetailApproval = {
  approvalId: string;
  attemptId: string;
  toolName: string;
  toolInput: Record<string, unknown>;
  riskLevel: string | null;
  status: string;
  decidedAt: string | null;
  reason: string | null;
  createdAt: string;
};

export type TaskCenter2DetailArtifact = {
  artifactId: string;
  attemptId: string;
  artifactType: string;
  producer: string;
  contentPlain: string | null;
  storagePath: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  hash: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
};

export type TaskCenter2ExecutionEvent = {
  eventId: string;
  cursor: number;
  attemptId: string;
  runtimeRunId: string;
  sequenceNo: number;
  eventType: 'RUN_STARTED' | 'RUNTIME_HEARTBEAT' | 'AGENT_STATUS' | 'COMMAND_COMPLETED'
    | 'ARTIFACT_PUBLISHED' | 'APPROVAL_REQUIRED' | 'APPROVAL_RESOLVED' | 'ERROR'
    | 'RUN_COMPLETED' | 'RUN_FAILED' | 'RUN_ABORTED';
  payload: Record<string, unknown>;
  occurredAt: string;
  receivedAt: string;
};

export type TaskCenter2DetailFollowUp = {
  followUpId: string;
  parentAttemptId: string;
  attemptId: string;
  actor: string;
  feedback: string;
  requestedAcceptance: string;
  additionalContext: Record<string, unknown>;
  attemptNumber: number;
  attemptStatus: string;
  errorCode: string | null;
  errorMessage: string | null;
  acceptanceDecision: string | null;
  acceptanceReason: string | null;
  acceptanceAt: string | null;
  createdAt: string;
};

export type TaskCenter2TaskDetail = {
  availability: 'ready' | 'partial';
  fetchedAt: string;
  staleAfterMs: number;
  task: TaskCenter2Task;
  attempts: TaskCenter2Attempt[];
  approvals: TaskCenter2DetailApproval[];
  artifacts: TaskCenter2DetailArtifact[];
  events: TaskCenter2ExecutionEvent[];
  followUps: TaskCenter2DetailFollowUp[];
  warnings: TaskCenter2Warning[];
};

export type TaskCenter2Approval = {
  approvalId: string;
  taskId: string;
  attemptId: string;
  toolName: string;
  riskLevel: string;
  expiresAt: string;
  createdAt: string;
};

export type TaskCenter2Artifact = {
  artifactId: string;
  taskId: string;
  attemptId: string;
  artifactType: string;
  producer: string;
  contentExcerpt: string | null;
  createdAt: string;
};

export type TaskCenter2Dashboard = {
  availability: 'ready' | 'partial' | 'unavailable';
  unavailableReason: 'PROJECT_NOT_REGISTERED' | 'CONTROL_PLANE_UNAVAILABLE' | 'TASK_DATA_UNAVAILABLE' | null;
  capabilities?: { independentTaskPlans: boolean };
  fetchedAt: string;
  staleAfterMs: number;
  project: {
    projectId: string;
    displayName: string;
    projectRef: string;
    controlProjectId: string | null;
  };
  dependencies: {
    controlPlane: { status: 'up' | 'degraded' | 'down' };
    runtimeDelivery: { status: 'up' | 'degraded' | 'misconfigured'; configurationReady: boolean };
  };
  summary: {
    totalTasks: number;
    activeTasks: number;
    waitingApproval: number;
    succeededTasks: number;
    failedTasks: number;
    lostTasks: number;
    abortedTasks: number;
    awaitingAcceptance: number;
  };
  tasks: TaskCenter2Task[];
  approvals: TaskCenter2Approval[];
  recentArtifacts: TaskCenter2Artifact[];
  approvalPolicy: TaskCenter2ApprovalPolicy | null;
  warnings: TaskCenter2Warning[];
};

export type TaskCenter2PlanNode = {
  nodeKey: string;
  title: string;
  objective: string;
  acceptanceCriteria: string[];
  priority: number;
  requiredCapabilities: string[];
  requiresHumanApproval: boolean;
  executable: boolean;
  capabilityWarnings: string[];
  executionState: string;
  dependsOn: string[];
};

export type TaskCenter2Plan = {
  planId: string;
  projectId: string;
  currentVersionId: string | null;
  name: string;
  status: string;
  versionNumber: number;
  objective: string;
  publishedAt: string;
  nodes: TaskCenter2PlanNode[];
};

export type TaskCenter2PlanProposal = {
  proposalId: string;
  projectId: string;
  planId: string | null;
  status: 'PENDING_APPROVAL' | 'APPROVED' | 'PARTIALLY_APPROVED' | 'REJECTED' | 'STALE';
  payload: {
    name: string;
    objective: string;
    nodes: TaskCenter2PlanNode[];
  };
  createdAt: string;
};

export type TaskCenter2Evidence = {
  artifactId: string;
  artifactType: string;
  producer: string;
  content: string | null;
  metadata: Record<string, unknown>;
  observedAt: string;
};

export type TaskCenter2Report = {
  reportId: string;
  taskId: string;
  attemptId: string;
  attemptStatus: 'SUCCEEDED' | 'FAILED' | 'LOST' | 'ABORTED';
  agentClaims: TaskCenter2Evidence[];
  systemEvidence: TaskCenter2Evidence[];
  generatedAt: string;
  verificationId: string | null;
  decision: 'PASSED' | 'FAILED' | null;
  reason: string | null;
  verifiedAt: string | null;
};

export type TaskCenter2WorkOrderStatus = 'CLAIMED' | 'DISPATCHING' | 'DISPATCHED' | 'RUNNING'
  | 'WAITING_APPROVAL' | 'AWAITING_VERIFICATION' | 'VERIFIED' | 'REJECTED'
  | 'FAILED' | 'LOST' | 'ABORTED';

export type TaskCenter2WorkOrder = {
  workOrderId: string;
  projectId: string;
  planId: string;
  planVersionId: string;
  nodeKey: string;
  title: string;
  objective: string;
  acceptanceCriteria: string[];
  requiredCapabilities: string[];
  createdAt: string;
  status: TaskCenter2WorkOrderStatus;
  statusReason: string | null;
  updatedAt: string;
  taskId: string;
  initialAttemptId: string;
  reports: TaskCenter2Report[];
};

export type TaskCenter2WorkflowStage = 'DESCRIBE' | 'PLAN' | 'EXECUTE' | 'VERIFY';

export type TaskCenter2Snapshot = {
  dashboard: TaskCenter2Dashboard | null;
  plans: TaskCenter2Plan[];
  proposals: TaskCenter2PlanProposal[];
  workOrders: TaskCenter2WorkOrder[];
};

export const EMPTY_TASK_CENTER_2_SNAPSHOT: TaskCenter2Snapshot = {
  dashboard: null,
  plans: [],
  proposals: [],
  workOrders: [],
};
