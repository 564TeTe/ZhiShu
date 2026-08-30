package com.zhishu.profile;

import java.util.List;
import java.util.UUID;

public record ExecutionProfileView(
        UUID profileId,
        UUID projectId,
        String profileName,
        ExecutorType executor,
        String modelAlias,
        ExecutionAccessMode accessMode,
        List<Capability> capabilities,
        List<Capability> requireApprovalFor,
        boolean enabled
) {
}
