package org.example.claridoc.repository;

import org.example.claridoc.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

public interface DocumentRepository extends JpaRepository<Document, Long> {

    Optional<Document> findByIdAndUserId(Long id, Long userId);

    List<Document> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Document> findTop3ByUserIdAndIdNot(Long userId, Long id);

    /** Returns the document only if it belongs to this user, otherwise 404. */
    default Document owned(Long id, Long userId) {
        return findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));
    }
}
