package com.zhishu.approval;

import java.nio.file.Path;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;

import com.zhishu.task.TaskNotFoundException;

@Service
public class ProjectApprovalPolicyService {

    private final ProjectApprovalPolicyRepository policies;
    private final Clock clock;

    @Autowired
    public ProjectApprovalPolicyService(ProjectApprovalPolicyRepository policies) {
        this(policies, Clock.systemUTC());
    }

    ProjectApprovalPolicyService(ProjectApprovalPolicyRepository policies, Clock clock) {
        this.policies = policies;
        this.clock = clock;
    }

    public ProjectApprovalPolicyView get(UUID projectId) {
        return policies.findByProjectId(projectId)
                .orElseThrow(() -> new TaskNotFoundException("Project approval policy was not found: " + projectId));
    }

    public ApprovalPolicySnapshot resolve(UUID projectId, ApprovalMode requestedMode) {
        return get(projectId).resolve(requestedMode);
    }

    public ApprovalPolicySnapshot resolveForRoot(
            UUID projectId,
            ApprovalMode requestedMode,
            String projectRoot
    ) {
        Path root = Path.of(projectRoot).normalize();
        if (!root.isAbsolute()) {
            throw new IllegalArgumentException("Approval policy project root must be absolute");
        }
        ApprovalPolicySnapshot base = resolve(projectId, requestedMode);
        return new ApprovalPolicySnapshot(
                base.mode(), base.requestedMode(), root.toString(), base.allowedDirectories(),
                base.trustedCommands(), base.approvalTimeoutSeconds()
        );
    }

    public ProjectApprovalPolicyView update(
            UUID projectId,
            ApprovalMode mode,
            List<String> allowedDirectories,
            List<List<String>> trustedCommands,
            int timeoutSeconds
    ) {
        ProjectApprovalPolicyView current = get(projectId);
        return update(projectId, mode, allowedDirectories, trustedCommands, timeoutSeconds,
                current.revision(), "legacy-control-v1", "legacy-" + UUID.randomUUID());
    }

    public ProjectApprovalPolicyView update(
            UUID projectId,
            ApprovalMode mode,
            List<String> allowedDirectories,
            List<List<String>> trustedCommands,
            int timeoutSeconds,
            long baseRevision,
            String actor,
            String clientRequestId
    ) {
        if (mode == null) throw new IllegalArgumentException("mode is required");
        if (timeoutSeconds < 5 || timeoutSeconds > 300) {
            throw new IllegalArgumentException("approvalTimeoutSeconds must be between 5 and 300");
        }
        String normalizedActor = requireText(actor, "actor", 200);
        String normalizedRequestId = requireText(clientRequestId, "clientRequestId", 120);
        ProjectApprovalPolicyView current = get(projectId);
        List<String> directories = normalizeDirectories(current.projectRoot(), allowedDirectories);
        List<List<String>> commands = normalizeCommands(trustedCommands);
        String requestHash = requestHash(mode, directories, commands, timeoutSeconds, baseRevision);
        ProjectApprovalPolicyView replay = policies.findReplay(
                projectId, normalizedActor, normalizedRequestId, requestHash
        ).orElse(null);
        if (replay != null) return replay;
        return policies.apply(new ProjectApprovalPolicyUpdateCommand(
                projectId, mode, directories, commands, timeoutSeconds, baseRevision,
                normalizedActor, normalizedRequestId, requestHash, clock.instant()
        ));
    }

    private List<String> normalizeDirectories(String projectRoot, List<String> values) {
        Path root = Path.of(projectRoot).toAbsolutePath().normalize();
        List<String> normalized = values == null || values.isEmpty() ? List.of(".") : values.stream()
                .map(String::trim)
                .filter(value -> !value.isEmpty())
                .distinct()
                .toList();
        for (String value : normalized) {
            Path candidate = root.resolve(value).normalize();
            if (Path.of(value).isAbsolute() || !candidate.startsWith(root)) {
                throw new IllegalArgumentException("Allowed directory must be relative and inside the project: " + value);
            }
        }
        return normalized;
    }

    private List<List<String>> normalizeCommands(List<List<String>> values) {
        if (values == null) return List.of();
        return values.stream().map(command -> {
            if (command == null) throw new IllegalArgumentException("Trusted command cannot be null");
            List<String> tokens = command.stream().map(String::trim).filter(token -> !token.isEmpty()).toList();
            if (tokens.isEmpty()) throw new IllegalArgumentException("Trusted command cannot be empty");
            return tokens;
        }).distinct().toList();
    }

    private String requireText(String value, String field, int maximumLength) {
        if (value == null || value.isBlank()) throw new IllegalArgumentException(field + " is required");
        String normalized = value.trim();
        if (normalized.length() > maximumLength) {
            throw new IllegalArgumentException(field + " must be at most " + maximumLength + " characters");
        }
        return normalized;
    }

    private String requestHash(
            ApprovalMode mode,
            List<String> directories,
            List<List<String>> commands,
            int timeoutSeconds,
            long baseRevision
    ) {
        String directoryPayload = directories.stream().map(this::lengthPrefixed).collect(Collectors.joining());
        String commandPayload = commands.stream()
                .map(command -> command.stream().map(this::lengthPrefixed).collect(Collectors.joining()))
                .map(this::lengthPrefixed)
                .collect(Collectors.joining());
        String value = mode.name() + "|" + timeoutSeconds + "|" + baseRevision
                + "|" + lengthPrefixed(directoryPayload) + "|" + lengthPrefixed(commandPayload);
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException error) {
            throw new IllegalStateException("SHA-256 is unavailable", error);
        }
    }

    private String lengthPrefixed(String value) {
        return value.length() + ":" + value;
    }
}
