package com.zhishu.approval;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record ProjectApprovalPolicyUpdateCommand(
        UUID projectId,
        ApprovalMode mode,
        List<String> allowedDirectories,
        List<List<String>> trustedCommands,
        int approvalTimeoutSeconds,
        long baseRevision,
        String actor,
        String clientRequestId,
        String requestHash,
        Instant updatedAt
) {
}
