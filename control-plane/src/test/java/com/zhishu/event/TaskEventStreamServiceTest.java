package com.zhishu.event;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.zhishu.task.TaskRepository;
import com.zhishu.task.TaskView;

class TaskEventStreamServiceTest {

    @Test
    void returnsBoundedDurableHistoryForAnExistingTask() {
        UUID taskId = UUID.randomUUID();
        TaskEventRepository events = mock(TaskEventRepository.class);
        TaskRepository tasks = mock(TaskRepository.class);
        StoredTaskEvent event = new StoredTaskEvent(
                17L, "event-17", taskId, UUID.randomUUID(), "run-1", 3L,
                RuntimeEventType.COMMAND_COMPLETED, Map.of("toolName", "Write", "isError", false),
                Instant.parse("2026-08-22T00:00:00Z"), Instant.parse("2026-08-22T00:00:01Z")
        );
        when(tasks.findById(taskId)).thenReturn(Optional.of(mock(TaskView.class)));
        when(events.findAfter(taskId, 12L, 50)).thenReturn(List.of(event));

        List<StoredTaskEvent> result = new TaskEventStreamService(events, tasks).history(taskId, 12L, 50);

        assertThat(result).containsExactly(event);
        verify(events).findAfter(taskId, 12L, 50);
    }

    @Test
    void rejectsUnsafeHistoryBoundsBeforeReadingEvents() {
        UUID taskId = UUID.randomUUID();
        TaskEventRepository events = mock(TaskEventRepository.class);
        TaskRepository tasks = mock(TaskRepository.class);
        when(tasks.findById(taskId)).thenReturn(Optional.of(mock(TaskView.class)));
        TaskEventStreamService service = new TaskEventStreamService(events, tasks);

        assertThatThrownBy(() -> service.history(taskId, -1L, 20))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.history(taskId, 0L, 201))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
