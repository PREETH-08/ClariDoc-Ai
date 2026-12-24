package org.example.claridoc.service;

import org.example.claridoc.entity.Document;
import org.example.claridoc.repository.ChatMessageRepository;
import org.example.claridoc.repository.DocumentRepository;
import org.example.claridoc.repository.TaskRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.file.Path;

@Service
public class DocumentDeletionService {

    private final DocumentRepository documents;
    private final TaskRepository tasks;
    private final ChatMessageRepository messages;

    public DocumentDeletionService(DocumentRepository documents, TaskRepository tasks,
                                   ChatMessageRepository messages) {
        this.documents = documents;
        this.tasks = tasks;
        this.messages = messages;
    }

    @Transactional
    public Path deleteOwned(Long documentId, Long userId) {
        Document document = documents.owned(documentId, userId);
        Path file = Path.of(document.getFilePath());
        tasks.deleteByUserIdAndDocumentId(userId, documentId);
        messages.deleteByUserIdAndDocumentId(userId, documentId);
        documents.delete(document);
        return file;
    }
}
