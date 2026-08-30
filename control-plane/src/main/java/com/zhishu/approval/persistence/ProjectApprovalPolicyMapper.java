package com.zhishu.approval.persistence;

import java.time.Instant;
import java.util.UUID;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Insert;

@Mapper
interface ProjectApprovalPolicyMapper {

    String COLUMNS = """
            SELECT p.id::text AS projectId,
                   p.runtime_project_ref AS projectRoot,
                   COALESCE(pap.mode, 'MANUAL') AS mode,
                   COALESCE(pap.allowed_directories, '["."]'::jsonb)::text AS allowedDirectoriesJson,
                   COALESCE(pap.trusted_commands, '[]'::jsonb)::text AS trustedCommandsJson,
                   COALESCE(pap.approval_timeout_seconds, 45) AS approvalTimeoutSeconds,
                   COALESCE(pap.revision, 1) AS revision,
                   COALESCE(pap.updated_at, p.updated_at) AS updatedAt
            FROM project p
            LEFT JOIN project_approval_policy pap ON pap.project_id = p.id
            """;

    @Select(COLUMNS + " WHERE p.id = #{projectId}")
    ProjectApprovalPolicyRow findByProjectId(@Param("projectId") UUID projectId);

    @Select("SELECT id::text FROM project WHERE id = #{projectId} FOR UPDATE")
    String lockProject(@Param("projectId") UUID projectId);

    @Select("""
            INSERT INTO project_approval_policy (
                project_id, mode, allowed_directories, trusted_commands,
                approval_timeout_seconds, revision, created_at, updated_at
            ) VALUES (
                #{projectId}, #{mode}, CAST(#{directoriesJson} AS jsonb),
                CAST(#{commandsJson} AS jsonb), #{timeoutSeconds}, #{resultingRevision}, #{updatedAt}, #{updatedAt}
            )
            ON CONFLICT (project_id) DO UPDATE
            SET mode = EXCLUDED.mode,
                allowed_directories = EXCLUDED.allowed_directories,
                trusted_commands = EXCLUDED.trusted_commands,
                approval_timeout_seconds = EXCLUDED.approval_timeout_seconds,
                revision = EXCLUDED.revision,
                updated_at = EXCLUDED.updated_at
            WHERE project_approval_policy.revision = #{baseRevision}
            RETURNING project_id::text
            """)
    String saveIfRevision(
            @Param("projectId") UUID projectId,
            @Param("mode") String mode,
            @Param("directoriesJson") String directoriesJson,
            @Param("commandsJson") String commandsJson,
            @Param("timeoutSeconds") int timeoutSeconds,
            @Param("baseRevision") long baseRevision,
            @Param("resultingRevision") long resultingRevision,
            @Param("updatedAt") Instant updatedAt
    );

    @Select("""
            SELECT request_hash AS requestHash, after_snapshot::text AS afterSnapshotJson
            FROM project_approval_policy_change
            WHERE project_id = #{projectId}
              AND actor = #{actor}
              AND client_request_id = #{clientRequestId}
            """)
    ProjectApprovalPolicyChangeRow findReplay(
            @Param("projectId") UUID projectId,
            @Param("actor") String actor,
            @Param("clientRequestId") String clientRequestId
    );

    @Insert("""
            INSERT INTO project_approval_policy_change (
                id, project_id, actor, client_request_id, request_hash,
                base_revision, resulting_revision, before_snapshot, after_snapshot, created_at
            ) VALUES (
                #{id}, #{projectId}, #{actor}, #{clientRequestId}, #{requestHash},
                #{baseRevision}, #{resultingRevision}, CAST(#{beforeSnapshot} AS jsonb),
                CAST(#{afterSnapshot} AS jsonb), #{createdAt}
            )
            """)
    void insertAudit(
            @Param("id") UUID id,
            @Param("projectId") UUID projectId,
            @Param("actor") String actor,
            @Param("clientRequestId") String clientRequestId,
            @Param("requestHash") String requestHash,
            @Param("baseRevision") long baseRevision,
            @Param("resultingRevision") long resultingRevision,
            @Param("beforeSnapshot") String beforeSnapshot,
            @Param("afterSnapshot") String afterSnapshot,
            @Param("createdAt") Instant createdAt
    );
}
