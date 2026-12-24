package org.example.claridoc.repository;

import org.example.claridoc.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    List<ChatMessage> findTop6ByUserIdAndDocumentIdOrderByIdDesc(Long userId, Long documentId);
    List<ChatMessage> findTop6ByUserIdAndDocumentIdIsNullOrderByIdDesc(Long userId);

    List<ChatMessage> findByUserIdAndDocumentIdOrderByIdAsc(Long userId, Long documentId);
    List<ChatMessage> findByUserIdAndDocumentIdIsNullOrderByIdAsc(Long userId);

    long deleteByUserIdAndDocumentId(Long userId, Long documentId);
}
