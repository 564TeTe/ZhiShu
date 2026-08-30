package com.zhishu.task;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

import com.zhishu.event.RuntimeEventType;
import com.zhishu.event.StoredTaskEvent;
import com.zhishu.event.TaskEventStreamService;

class ProjectControlTaskHistoryControllerTest {

    @Test
    void verifiesProjectOwnershipBeforeReadingRuntimeEventHistory() {
        UUID projectId = UUID.randomUUID();
        UUID taskId = UUID.randomUUID();
        TaskApplicationService tasks = mock(TaskApplicationService.class);
        TaskEventStreamService events = mock(TaskEventStreamService.class);
        StoredTaskEvent event = new StoredTaskEvent(
                5L, "event-5", taskId, UUID.randomUUID(), "run-1", 1L,
                RuntimeEventType.RUN_STARTED, Map.of(),
                Instant.parse("2026-08-22T00:00:00Z"), Instant.parse("2026-08-22T00:00:01Z")
        );
        when(tasks.getForProject(projectId, taskId)).thenReturn(mock(TaskView.class));
        when(events.history(taskId, 0L, 200)).thenReturn(List.of(event));
        ProjectControlTaskHistoryController controller = new ProjectControlTaskHistoryController(tasks, events);

        List<StoredTaskEvent> result = controller.events(projectId, taskId, 0L, 200);

        assertThat(result).containsExactly(event);
        InOrder order = inOrder(tasks, events);
        order.verify(tasks).getForProject(projectId, taskId);
        order.verify(events).history(taskId, 0L, 200);
    }
}
