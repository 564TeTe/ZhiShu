package com.zhishu.approval;

import java.util.Optional;
import java.util.UUID;

public interface ProjectApprovalPolicyRepository {
    Optional<ProjectApprovalPolicyView> findByProjectId(UUID projectId);

    Optional<ProjectApprovalPolicyView> findReplay(
            UUID projectId,
            String actor,
            String clientRequestId,
            String requestHash
    );

    ProjectApprovalPolicyView apply(ProjectApprovalPolicyUpdateCommand command);
}
