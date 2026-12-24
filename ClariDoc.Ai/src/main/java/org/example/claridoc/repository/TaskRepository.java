package org.example.claridoc.repository;

import org.example.claridoc.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, Long> {

    Optional<Task> findByIdAndUserId(Long id, Long userId);

    long deleteByUserIdAndDocumentId(Long userId, Long documentId);

    List<Task> findByUserIdAndDoneOrderByDueDateAsc(Long userId, boolean done);

    List<Task> findByUserIdAndDoneAndDueDateBetweenOrderByDueDateAsc(
            Long userId, boolean done, LocalDateTime from, LocalDateTime to);

    List<Task> findByUserIdAndDoneAndRemindAtLessThanEqual(Long userId, boolean done, LocalDateTime now);

    default Task owned(Long id, Long userId) {
        return findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Not found"));
    }
}
