package org.example.claridoc.controller;

import org.example.claridoc.dto.Dtos.*;
import org.example.claridoc.entity.Document;
import org.example.claridoc.entity.Task;
import org.example.claridoc.repository.DocumentRepository;
import org.example.claridoc.repository.TaskRepository;
import org.example.claridoc.util.Utils;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskRepository tasks;
    private final DocumentRepository docs;
    private final ObjectMapper mapper;

    /** status: pending (default) | done | upcoming (due in the next 7 days) */
    @GetMapping
    public List<TaskResponse> list(@RequestParam(defaultValue = "pending") String status,
                                   @AuthenticationPrincipal Long userId) {
        LocalDateTime now = LocalDateTime.now();
        List<Task> rows = switch (status) {
            case "done" -> tasks.findByUserIdAndDoneOrderByDueDateAsc(userId, true);
            case "upcoming" -> tasks.findByUserIdAndDoneAndDueDateBetweenOrderByDueDateAsc(
                    userId, false, now, now.plusDays(7));
            default -> tasks.findByUserIdAndDoneOrderByDueDateAsc(userId, false);
        };
        return rows.stream().map(TaskResponse::from).toList();
    }

    @PostMapping
    public ResponseEntity<TaskResponse> create(@Valid @RequestBody TaskCreate req, @AuthenticationPrincipal Long userId) {
        if (req.documentId() != null) {
            docs.owned(req.documentId(), userId);
        }
        Task t = new Task();
        t.setUserId(userId);
        t.setTitle(req.title());
        t.setDueDate(req.dueDate());
        t.setRemindAt(req.remindAt());
        t.setDocumentId(req.documentId());
        tasks.save(t);
        return ResponseEntity.status(HttpStatus.CREATED).body(TaskResponse.from(t));
    }

    @PatchMapping("/{id}")
    public TaskResponse update(@PathVariable Long id, @RequestBody TaskUpdate req,
                               @AuthenticationPrincipal Long userId) {
        Task t = tasks.owned(id, userId);
        if (req.title() != null) t.setTitle(req.title());
        if (req.dueDate() != null) t.setDueDate(req.dueDate());
        if (req.remindAt() != null) t.setRemindAt(req.remindAt());
        if (req.done() != null) t.setDone(req.done());
        tasks.save(t);
        return TaskResponse.from(t);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @AuthenticationPrincipal Long userId) {
        tasks.delete(tasks.owned(id, userId));
        return ResponseEntity.noContent().build();
    }

    /** The frontend polls this to show reminder popups. */
    @GetMapping("/reminders/due")
    public List<TaskResponse> dueReminders(@AuthenticationPrincipal Long userId) {
        return tasks.findByUserIdAndDoneAndRemindAtLessThanEqual(userId, false, LocalDateTime.now())
                .stream().map(TaskResponse::from).toList();
    }

    /** Creates "Prepare: ..." tasks from a document's requirements and required documents. */
    @PostMapping("/checklist/{documentId}")
    public ResponseEntity<List<TaskResponse>> checklist(@PathVariable Long documentId,
                                                        @AuthenticationPrincipal Long userId) {
        Document doc = docs.owned(documentId, userId);
        var analysis = Utils.analysisOf(mapper, doc);

        List<String> items = new java.util.ArrayList<>(Utils.list(analysis, "required_documents"));
        items.addAll(Utils.list(analysis, "requirements"));

        List<Task> created = items.stream().map(item -> {
            Task t = new Task();
            t.setUserId(userId);
            t.setDocumentId(doc.getId());
            t.setTitle(Utils.truncate("Prepare: " + item, 200));
            return tasks.save(t);
        }).toList();

        return ResponseEntity.status(HttpStatus.CREATED)
                .body(created.stream().map(TaskResponse::from).toList());
    }
}
