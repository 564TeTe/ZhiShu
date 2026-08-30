package com.zhishu.profile;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.zhishu.task.TaskNotFoundException;

/**
 * Resolves the intuitive Task Center 2 execution choices into a durable
 * Control Plane profile. The deterministic id makes browser retries safe and
 * keeps every Work Order pinned to an immutable profile snapshot.
 */
@Service
public class ExecutionProfileService {

    private static final List<Capability> READ_ONLY_CAPABILITIES = List.of(
            Capability.READ_FILE, Capability.SEARCH_CODE
    );
    private static final List<Capability> STANDARD_CAPABILITIES = List.of(
            Capability.READ_FILE, Capability.WRITE_FILE, Capability.SEARCH_CODE, Capability.TEST
    );
    private static final List<Capability> FULL_CAPABILITIES = List.of(
            Capability.READ_FILE, Capability.WRITE_FILE, Capability.SEARCH_CODE,
            Capability.SHELL, Capability.GIT, Capability.TEST
    );

    private final JdbcTemplate jdbc;
    private final ObjectMapper objectMapper;

    public ExecutionProfileService(JdbcTemplate jdbc, ObjectMapper objectMapper) {
        this.jdbc = jdbc;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public ExecutionProfileView resolve(
            UUID projectId,
            ExecutorType executor,
            String requestedModelAlias,
            ExecutionAccessMode accessMode
    ) {
        requireProject(projectId);
        String modelAlias = normalizeModelAlias(requestedModelAlias);
        ExecutionAccessMode effectiveAccessMode = accessMode == null
                ? ExecutionAccessMode.STANDARD
                : accessMode;
        if (executor == ExecutorType.OPENCODE && effectiveAccessMode != ExecutionAccessMode.READ_ONLY) {
            throw new IllegalArgumentException("OpenCode formal tasks currently support read-only access only");
        }

        List<Capability> capabilities = capabilities(effectiveAccessMode);
        List<Capability> approvals = capabilities.stream()
                .filter(capability -> capability == Capability.WRITE_FILE
                        || capability == Capability.SHELL
                        || capability == Capability.GIT
                        || capability == Capability.TEST)
                .toList();
        UUID profileId = stableProfileId(projectId, executor, modelAlias, effectiveAccessMode);
        String profileName = profileName(executor, modelAlias, effectiveAccessMode);

        jdbc.update("""
                INSERT INTO agent_profile (
                    id, project_id, name, executor, model_alias, capabilities,
                    permission_policy, timeout_seconds, prompt_version, enabled
                ) VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb), CAST(? AS jsonb), 600, 'task-v1', TRUE)
                ON CONFLICT (id) DO UPDATE SET
                    name = EXCLUDED.name,
                    model_alias = EXCLUDED.model_alias,
                    capabilities = EXCLUDED.capabilities,
                    permission_policy = EXCLUDED.permission_policy,
                    enabled = TRUE,
                    updated_at = now()
                WHERE agent_profile.project_id = EXCLUDED.project_id
                """, profileId, projectId, profileName, executor.wireValue(), modelAlias,
                write(capabilities), write(Map.of("requireApprovalFor", approvals)));

        return new ExecutionProfileView(
                profileId, projectId, profileName, executor, modelAlias, effectiveAccessMode,
                capabilities, approvals, true
        );
    }

    private void requireProject(UUID projectId) {
        Integer count = jdbc.queryForObject("SELECT count(*) FROM project WHERE id = ?", Integer.class, projectId);
        if (count == null || count == 0) {
            throw new TaskNotFoundException("Project was not found: " + projectId);
        }
    }

    private String normalizeModelAlias(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 200) {
            throw new IllegalArgumentException("modelAlias must not exceed 200 characters");
        }
        return normalized;
    }

    private List<Capability> capabilities(ExecutionAccessMode mode) {
        List<Capability> values = switch (mode) {
            case READ_ONLY -> READ_ONLY_CAPABILITIES;
            case STANDARD -> STANDARD_CAPABILITIES;
            case FULL -> FULL_CAPABILITIES;
        };
        List<Capability> ordered = new ArrayList<>(values);
        ordered.sort(Comparator.comparing(Enum::name));
        return List.copyOf(ordered);
    }

    private UUID stableProfileId(
            UUID projectId,
            ExecutorType executor,
            String modelAlias,
            ExecutionAccessMode accessMode
    ) {
        String identity = "task-center-2|" + projectId + "|" + executor.wireValue()
                + "|" + (modelAlias == null ? "default" : modelAlias) + "|" + accessMode.name();
        return UUID.nameUUIDFromBytes(identity.getBytes(StandardCharsets.UTF_8));
    }

    private String profileName(ExecutorType executor, String modelAlias, ExecutionAccessMode accessMode) {
        String executorName = switch (executor) {
            case CLAUDE -> "Claude";
            case CODEX -> "Codex";
            case OPENCODE -> "OpenCode";
        };
        String accessName = switch (accessMode) {
            case READ_ONLY -> "只读分析";
            case STANDARD -> "安全执行";
            case FULL -> "完整工具";
        };
        return executorName + " · " + (modelAlias == null ? "默认模型" : modelAlias) + " · " + accessName;
    }

    private String write(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException error) {
            throw new IllegalStateException("Execution profile JSON serialization failed", error);
        }
    }
}
