package com.zhishu.profile;

import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/internal/project-control/v1/projects/{projectId}/execution-profiles")
public class ExecutionProfileController {

    private final ExecutionProfileService profiles;

    public ExecutionProfileController(ExecutionProfileService profiles) {
        this.profiles = profiles;
    }

    @PostMapping("/resolve")
    @ResponseStatus(HttpStatus.CREATED)
    public ExecutionProfileView resolve(
            @PathVariable UUID projectId,
            @Valid @RequestBody ResolveExecutionProfileRequest request
    ) {
        return profiles.resolve(projectId, request.executor(), request.modelAlias(), request.accessMode());
    }

    public record ResolveExecutionProfileRequest(
            @NotNull ExecutorType executor,
            String modelAlias,
            @NotNull ExecutionAccessMode accessMode
    ) {
    }
}
