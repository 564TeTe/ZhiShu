package com.zhishu.approval.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Repository;
import org.springframework.transaction.support.TransactionTemplate;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zhishu.approval.ApprovalMode;
import com.zhishu.approval.ProjectApprovalPolicyRepository;
import com.zhishu.approval.ProjectApprovalPolicyConflictException;
import com.zhishu.approval.ProjectApprovalPolicyUpdateCommand;
import com.zhishu.approval.ProjectApprovalPolicyView;
import com.zhishu.task.TaskNotFoundException;

@Repository
public class MyBatisProjectApprovalPolicyRepository implements ProjectApprovalPolicyRepository {
    private static final TypeReference<List<String>> DIRECTORIES = new TypeReference<>() { };
    private static final TypeReference<List<List<String>>> COMMANDS = new TypeReference<>() { };

    private final ProjectApprovalPolicyMapper mapper;
    private final ObjectMapper objectMapper;
    private final TransactionTemplate transactions;

    public MyBatisProjectApprovalPolicyRepository(
            ProjectApprovalPolicyMapper mapper,
            ObjectMapper objectMapper,
            TransactionTemplate transactions
    ) {
        this.mapper = mapper;
        this.objectMapper = objectMapper;
        this.transactions = transactions;
    }

    @Override
    public Optional<ProjectApprovalPolicyView> findByProjectId(UUID projectId) {
        return Optional.ofNullable(mapper.findByProjectId(projectId)).map(this::toView);
    }

    @Override
    public Optional<ProjectApprovalPolicyView> findReplay(
            UUID projectId,
            String actor,
            String clientRequestId,
            String requestHash
    ) {
        ProjectApprovalPolicyChangeRow row = mapper.findReplay(projectId, actor, clientRequestId);
        if (row == null) return Optional.empty();
        if (!requestHash.equals(row.getRequestHash())) {
            throw new ProjectApprovalPolicyConflictException(
                    "clientRequestId was reused with different approval policy content."
            );
        }
        try {
            return Optional.of(objectMapper.readValue(row.getAfterSnapshotJson(), ProjectApprovalPolicyView.class));
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Stored approval policy audit is invalid", error);
        }
    }

    @Override
    public ProjectApprovalPolicyView apply(ProjectApprovalPolicyUpdateCommand command) {
        ProjectApprovalPolicyView result = transactions.execute(status -> applyInTransaction(command));
        if (result == null) throw new IllegalStateException("Approval policy transaction returned no result");
        return result;
    }

    private ProjectApprovalPolicyView applyInTransaction(ProjectApprovalPolicyUpdateCommand command) {
        ProjectApprovalPolicyView replay = findReplay(
                command.projectId(), command.actor(), command.clientRequestId(), command.requestHash()
        ).orElse(null);
        if (replay != null) return replay;
        if (mapper.lockProject(command.projectId()) == null) {
            throw new TaskNotFoundException("Project approval policy was not found: " + command.projectId());
        }
        replay = findReplay(
                command.projectId(), command.actor(), command.clientRequestId(), command.requestHash()
        ).orElse(null);
        if (replay != null) return replay;
        ProjectApprovalPolicyView current = findByProjectId(command.projectId())
                .orElseThrow(() -> new TaskNotFoundException(
                        "Project approval policy was not found: " + command.projectId()
                ));
        if (current.revision() != command.baseRevision()) {
            throw new ProjectApprovalPolicyConflictException(
                    "Approval policy revision changed. Refresh the project policy before retrying."
            );
        }
        long resultingRevision = command.baseRevision() + 1;
        ProjectApprovalPolicyView next = new ProjectApprovalPolicyView(
                command.projectId(), current.projectRoot(), command.mode(), command.allowedDirectories(),
                command.trustedCommands(), command.approvalTimeoutSeconds(), resultingRevision, command.updatedAt()
        );
        try {
            String saved = mapper.saveIfRevision(
                    next.projectId(), next.mode().name(), objectMapper.writeValueAsString(next.allowedDirectories()),
                    objectMapper.writeValueAsString(next.trustedCommands()), next.approvalTimeoutSeconds(),
                    command.baseRevision(), resultingRevision, next.updatedAt()
            );
            if (saved == null) {
                throw new ProjectApprovalPolicyConflictException(
                        "Approval policy revision changed before the update was committed."
                );
            }
            mapper.insertAudit(
                    UUID.randomUUID(), next.projectId(), command.actor(), command.clientRequestId(),
                    command.requestHash(), command.baseRevision(), resultingRevision,
                    objectMapper.writeValueAsString(current), objectMapper.writeValueAsString(next), next.updatedAt()
            );
            return next;
        } catch (JsonProcessingException error) {
            throw new IllegalArgumentException("Approval policy cannot be serialized", error);
        }
    }

    private ProjectApprovalPolicyView toView(ProjectApprovalPolicyRow row) {
        try {
            return new ProjectApprovalPolicyView(
                    UUID.fromString(row.getProjectId()), row.getProjectRoot(), ApprovalMode.valueOf(row.getMode()),
                    objectMapper.readValue(row.getAllowedDirectoriesJson(), DIRECTORIES),
                    objectMapper.readValue(row.getTrustedCommandsJson(), COMMANDS),
                    row.getApprovalTimeoutSeconds(), row.getRevision(), row.getUpdatedAt()
            );
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Stored approval policy is invalid", error);
        }
    }
}
