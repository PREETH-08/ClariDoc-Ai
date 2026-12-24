package org.example.claridoc.repository;

import org.example.claridoc.entity.Bookmark;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BookmarkRepository extends JpaRepository<Bookmark, Long> {

    List<Bookmark> findByUserId(Long userId);

    Optional<Bookmark> findByUserIdAndOpportunityId(Long userId, Long opportunityId);

    void deleteByUserIdAndOpportunityId(Long userId, Long opportunityId);
}