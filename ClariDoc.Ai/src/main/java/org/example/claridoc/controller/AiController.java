package org.example.claridoc.controller;

import org.example.claridoc.dto.Dtos.*;
import org.example.claridoc.entity.ChatMessage;
import org.example.claridoc.entity.Document;
import org.example.claridoc.entity.User;
import org.example.claridoc.repository.ChatMessageRepository;
import org.example.claridoc.repository.DocumentRepository;
import org.example.claridoc.repository.UserRepository;
import org.example.claridoc.service.AiService;
import org.example.claridoc.util.Utils;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiController {

    private final DocumentRepository docs;
    private final ChatMessageRepository chats;
    private final UserRepository users;
    private final AiService ai;

    @PostMapping("/chat")
    public ChatResponse chat(@Valid @RequestBody ChatRequest req, @AuthenticationPrincipal Long userId) {
        String context = "No document selected. Answer general questions about ClariDoc AI.";
        if (req.documentId() != null) {
            context = Objects.toString(docs.owned(req.documentId(), userId).getText(), "");
        }

        String answer = ai.answer(req.question(), context, recentHistory(userId, req.documentId()));

        chats.save(message(userId, req.documentId(), "user", req.question()));
        chats.save(message(userId, req.documentId(), "assistant", answer));
        return new ChatResponse(answer);
    }

    @GetMapping("/chat/history")
    public List<ChatHistoryItem> history(@RequestParam(name = "document_id", required = false) Long documentId,
                                         @AuthenticationPrincipal Long userId) {
        List<ChatMessage> rows = documentId == null
                ? chats.findByUserIdAndDocumentIdIsNullOrderByIdAsc(userId)
                : chats.findByUserIdAndDocumentIdOrderByIdAsc(userId, documentId);
        return rows.stream()
                .map(m -> new ChatHistoryItem(m.getRole(), m.getContent(), m.getCreatedAt()))
                .toList();
    }

    @PostMapping("/translate")
    public Map<String, String> translate(@Valid @RequestBody TranslateRequest req,
                                         @AuthenticationPrincipal Long userId) {
        if (req.target() != null && !req.target().equals("ta") && !req.target().equals("en")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Target must be 'ta' or 'en'");
        }
        if ((req.documentId() == null) == (req.text() == null || req.text().isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Send exactly one of document_id or non-empty text");
        }
        String text;
        if (req.documentId() != null) {
            text = Objects.toString(docs.owned(req.documentId(), userId).getText(), "");
        } else {
            text = req.text();
        }
        String target = req.target() == null ? "ta" : req.target();
        return Map.of("translated", ai.translate(text, target, req.simplify()));
    }

    @PostMapping("/form-fill")
    public JsonNode formFill(@Valid @RequestBody DocIdRequest req, @AuthenticationPrincipal Long userId) {
        Document form = docs.owned(req.documentId(), userId);
        User user = users.findById(userId).orElseThrow();

        // Profile = the user's details plus text from up to 3 other documents
        StringBuilder profile = new StringBuilder()
                .append("Name: ").append(user.getFullName())
                .append("\nEmail: ").append(user.getEmail())
                .append("\nPhone: ").append(Objects.toString(user.getPhone(), ""))
                .append("\nInterests: ").append(Objects.toString(user.getInterests(), ""))
                .append("\n");
        for (Document d : docs.findTop3ByUserIdAndIdNot(userId, form.getId())) {
            profile.append(Utils.truncate(d.getText(), 3000)).append("\n");
        }
        return ai.fillForm(Objects.toString(form.getText(), ""), profile.toString());
    }

    @PostMapping("/compare")
    public CompareResponse compare(@Valid @RequestBody CompareRequest req, @AuthenticationPrincipal Long userId) {
        String a = Objects.toString(docs.owned(req.docAId(), userId).getText(), "");
        String b = Objects.toString(docs.owned(req.docBId(), userId).getText(), "");

        // Count lines that appear in only one version (blank lines ignored)
        Set<String> linesA = a.lines().collect(Collectors.toSet());
        Set<String> linesB = b.lines().collect(Collectors.toSet());
        int added = (int) b.lines().filter(l -> !l.isBlank() && !linesA.contains(l)).count();
        int removed = (int) a.lines().filter(l -> !l.isBlank() && !linesB.contains(l)).count();

        return new CompareResponse(added, removed, ai.compareReport(a, b));
    }

    // ---------- helpers ----------

    private List<Map<String, String>> recentHistory(Long userId, Long documentId) {
        List<ChatMessage> rows = documentId == null
                ? chats.findTop6ByUserIdAndDocumentIdIsNullOrderByIdDesc(userId)
                : chats.findTop6ByUserIdAndDocumentIdOrderByIdDesc(userId, documentId);
        List<Map<String, String>> history = new ArrayList<>();
        for (int i = rows.size() - 1; i >= 0; i--) {          // oldest first
            history.add(Map.of("role", rows.get(i).getRole(), "content", rows.get(i).getContent()));
        }
        return history;
    }

    private static ChatMessage message(Long userId, Long documentId, String role, String content) {
        ChatMessage m = new ChatMessage();
        m.setUserId(userId);
        m.setDocumentId(documentId);
        m.setRole(role);
        m.setContent(content);
        return m;
    }
}
