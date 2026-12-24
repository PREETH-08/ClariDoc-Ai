package org.example.claridoc.dto;

import org.example.claridoc.entity.*;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.*;

import java.time.LocalDateTime;
import java.util.List;

public final class Dtos {
    private Dtos() {}

    // ---------- Auth ----------
    public record SignUpRequest(
            @NotBlank @Size(min = 2, max = 120) String fullName,
            @NotBlank @Email String email,
            String phone,
            String interests,
            @NotBlank @Size(min = 8, max = 72) String password) {}

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record TokenResponse(String accessToken, String tokenType) {
        public TokenResponse(String accessToken) { this(accessToken, "bearer"); }
    }

    public record UserResponse(Long id, String fullName, String email, String phone, String interests) {
        public static UserResponse from(User u) {
            return new UserResponse(u.getId(), u.getFullName(), u.getEmail(), u.getPhone(), u.getInterests());
        }
    }

    // ---------- Documents ----------
    public record DocumentResponse(Long id, String filename, String folder, String docType,
                                   String mimeType, LocalDateTime createdAt) {
        public static DocumentResponse from(Document d) {
            return new DocumentResponse(d.getId(), d.getFilename(), d.getFolder(), d.getDocType(),
                    d.getMimeType(), d.getCreatedAt());
        }
    }

    public record DocumentDetail(Long id, String filename, String folder, String docType,
                                 LocalDateTime createdAt, JsonNode analysis, String text) {}

    public record DocumentUpdate(String filename, String folder) {}

    // ---------- Tasks ----------
    public record TaskCreate(@NotBlank @Size(max = 200) String title,
                             LocalDateTime dueDate, LocalDateTime remindAt, Long documentId) {}

    public record TaskUpdate(String title, LocalDateTime dueDate, LocalDateTime remindAt, Boolean done) {}

    public record TaskResponse(Long id, String title, LocalDateTime dueDate, LocalDateTime remindAt,
                               boolean done, Long documentId) {
        public static TaskResponse from(Task t) {
            return new TaskResponse(t.getId(), t.getTitle(), t.getDueDate(), t.getRemindAt(),
                    t.isDone(), t.getDocumentId());
        }
    }

    // ---------- Opportunities ----------
    public record OpportunityResponse(Long id, String title, String kind, String organization,
                                      LocalDateTime deadline, String eligibility, String requiredDocuments,
                                      String link, String tags) {
        public static OpportunityResponse from(Opportunity o) {
            return new OpportunityResponse(o.getId(), o.getTitle(), o.getKind(), o.getOrganization(),
                    o.getDeadline(), o.getEligibility(), o.getRequiredDocuments(), o.getLink(), o.getTags());
        }
    }

    public record BookmarkResponse(boolean bookmarked) {}

    // ---------- AI ----------
    public record ChatRequest(@NotBlank @Size(max = 2000) String question, Long documentId) {}
    public record ChatResponse(String answer) {}
    public record ChatHistoryItem(String role, String content, LocalDateTime createdAt) {}

    public record TranslateRequest(Long documentId, @Size(max = 12000) String text,
                                   String target, boolean simplify) {}

    public record DocIdRequest(@NotNull Long documentId) {}

    public record CompareRequest(@NotNull Long docAId, @NotNull Long docBId) {}
    public record CompareResponse(int addedLines, int removedLines, String report) {}

    // ---------- Tools ----------
    public record DocIdsRequest(@NotEmpty List<Long> documentIds) {}
    public record SplitRequest(@NotNull Long documentId, @Min(1) int pageFrom, @Min(1) int pageTo) {}
}
