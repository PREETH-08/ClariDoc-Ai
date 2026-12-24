package org.example.claridoc;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.example.claridoc.entity.Bookmark;
import org.example.claridoc.entity.ChatMessage;
import org.example.claridoc.entity.Document;
import org.example.claridoc.entity.Task;
import org.example.claridoc.repository.BookmarkRepository;
import org.example.claridoc.repository.ChatMessageRepository;
import org.example.claridoc.repository.DocumentRepository;
import org.example.claridoc.repository.TaskRepository;
import org.example.claridoc.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:ownership-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "claridoc.jwt-secret=ownership-test-secret-at-least-32-bytes-long",
        "claridoc.upload-dir=target/test-uploads"
})
class OwnershipAndIntegrityTest {

    @Autowired MockMvc mvc;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper mapper;
    @Autowired DocumentRepository documents;
    @Autowired TaskRepository tasks;
    @Autowired ChatMessageRepository messages;
    @Autowired BookmarkRepository bookmarks;

    @BeforeEach
    void cleanDatabase() {
        messages.deleteAll();
        tasks.deleteAll();
        documents.deleteAll();
        bookmarks.deleteAll();
    }

    @Test
    void cannotCreateTaskForAnotherUsersOrMissingDocument() throws Exception {
        Document otherUsersDocument = document(22L);
        String body = mapper.writeValueAsString(java.util.Map.of(
                "title", "Prepare documents", "document_id", otherUsersDocument.getId()));
        mvc.perform(post("/api/tasks").header("Authorization", bearer(11L))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/tasks").header("Authorization", bearer(11L))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Prepare documents\",\"document_id\":999999}"))
                .andExpect(status().isNotFound());
        assertEquals(0, tasks.count());
    }

    @Test
    void cannotFetchDownloadOrDeleteAnotherUsersDocument() throws Exception {
        Document document = document(22L);
        mvc.perform(get("/api/documents/" + document.getId()).header("Authorization", bearer(11L)))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/documents/" + document.getId() + "/file")
                        .header("Authorization", bearer(11L)))
                .andExpect(status().isNotFound());
        mvc.perform(delete("/api/documents/" + document.getId()).header("Authorization", bearer(11L)))
                .andExpect(status().isNotFound());
        assertEquals(1, documents.count());
    }

    @Test
    void documentDeleteRemovesOwnedTasksAndMessagesAndToleratesMissingFile() throws Exception {
        Document document = document(11L);
        task(11L, document.getId());
        task(22L, document.getId());
        message(11L, document.getId());
        message(22L, document.getId());

        mvc.perform(delete("/api/documents/" + document.getId()).header("Authorization", bearer(11L)))
                .andExpect(status().isNoContent());

        assertEquals(0, documents.count());
        assertEquals(1, tasks.count());
        assertEquals(1, messages.count());
    }

    @Test
    @Transactional
    void bookmarkPairMustBeUnique() {
        Bookmark first = bookmark(11L, 7L);
        bookmarks.saveAndFlush(first);
        assertThrows(DataIntegrityViolationException.class,
                () -> bookmarks.saveAndFlush(bookmark(11L, 7L)));
    }

    private String bearer(Long userId) { return "Bearer " + jwt.createToken(userId); }

    private Document document(Long userId) {
        Document d = new Document();
        d.setUserId(userId);
        d.setFilename("sample.pdf");
        d.setFilePath("target/test-uploads/missing-sample.pdf");
        d.setMimeType("application/pdf");
        return documents.saveAndFlush(d);
    }

    private void task(Long userId, Long documentId) {
        Task t = new Task();
        t.setUserId(userId);
        t.setDocumentId(documentId);
        t.setTitle("Task");
        tasks.saveAndFlush(t);
    }

    private void message(Long userId, Long documentId) {
        ChatMessage m = new ChatMessage();
        m.setUserId(userId);
        m.setDocumentId(documentId);
        m.setRole("user");
        m.setContent("Message");
        messages.saveAndFlush(m);
    }

    private Bookmark bookmark(Long userId, Long opportunityId) {
        Bookmark bookmark = new Bookmark();
        bookmark.setUserId(userId);
        bookmark.setOpportunityId(opportunityId);
        return bookmark;
    }
}
