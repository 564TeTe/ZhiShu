package com.zhishu.approval;

import java.util.List;
import java.util.UUID;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@RestController
@RequestMapping("/internal/project-control/v1")
public class ProjectControlApprovalReadController {

    private final ApprovalService approvals;
    private final ProjectApprovalPolicyService policies;

    public ProjectControlApprovalReadController(
            ApprovalService approvals,
            ProjectApprovalPolicyService policies
    ) {
        this.approvals = approvals;
        this.policies = policies;
    }

    @GetMapping("/tasks/{taskId}/approvals")
    public List<ApprovalView> pending(@PathVariable UUID taskId) {
        return approvals.pendingForTask(taskId);
    }

    @GetMapping("/projects/{projectId}/approval-policy")
    public ProjectApprovalPolicyView policy(@PathVariable UUID projectId) {
        return policies.get(projectId);
    }

    @PutMapping("/projects/{projectId}/approval-policy")
    public ProjectApprovalPolicyView updatePolicy(
            @PathVariable UUID projectId,
            @RequestHeader("X-Zhishu-Actor") String actor,
            @Valid @RequestBody UpdateApprovalPolicyRequest request
    ) {
        return policies.update(projectId, request.mode(), request.allowedDirectories(),
                request.trustedCommands(), request.approvalTimeoutSeconds(), request.baseRevision(),
                actor, request.clientRequestId());
    }

    public record UpdateApprovalPolicyRequest(
            @NotNull ApprovalMode mode,
            List<String> allowedDirectories,
            List<List<String>> trustedCommands,
            @Min(5) @Max(300) int approvalTimeoutSeconds,
            @Min(1) long baseRevision,
            @NotBlank @Size(max = 120) String clientRequestId
    ) { }
}
