package org.example.claridoc.controller;

import org.example.claridoc.dto.Dtos.*;
import org.example.claridoc.entity.Bookmark;
import org.example.claridoc.entity.Opportunity;
import org.example.claridoc.entity.User;
import org.example.claridoc.repository.BookmarkRepository;
import org.example.claridoc.repository.OpportunityRepository;
import org.example.claridoc.repository.UserRepository;
import org.example.claridoc.util.Utils;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Comparator;
import java.util.List;

@RestController
@RequestMapping("/api/opportunities")
@RequiredArgsConstructor
public class OpportunityController {

    private final OpportunityRepository opportunities;
    private final BookmarkRepository bookmarks;
    private final UserRepository users;

    @GetMapping
    public List<OpportunityResponse> list(@RequestParam(required = false) String kind,
                                          @RequestParam(required = false) String q) {
        return opportunities.findAll().stream()
                .filter(o -> kind == null || kind.equals(o.getKind()))
                .filter(o -> q == null || o.getTitle().toLowerCase().contains(q.toLowerCase()))
                .map(OpportunityResponse::from)
                .toList();
    }

    /** Top 10 opportunities whose tags match the user's interests. */
    @GetMapping("/recommended")
    public List<OpportunityResponse> recommended(@AuthenticationPrincipal Long userId) {
        User user = users.findById(userId).orElseThrow();
        var interests = Utils.csv(user.getInterests());
        return opportunities.findAll().stream()
                .sorted(Comparator.comparingInt(
                        (Opportunity o) -> -Utils.overlap(interests, Utils.csv(o.getTags()))))
                .limit(10)
                .map(OpportunityResponse::from)
                .toList();
    }

    @GetMapping("/bookmarks")
    public List<OpportunityResponse> myBookmarks(@AuthenticationPrincipal Long userId) {
        List<Long> ids = bookmarks.findByUserId(userId).stream().map(Bookmark::getOpportunityId).toList();
        return opportunities.findAllById(ids).stream().map(OpportunityResponse::from).toList();
    }

    @PostMapping("/{id}/bookmark")
    public ResponseEntity<BookmarkResponse> addBookmark(@PathVariable Long id,
                                                        @AuthenticationPrincipal Long userId) {
        if (!opportunities.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Opportunity not found");
        }
        if (bookmarks.findByUserIdAndOpportunityId(userId, id).isEmpty()) {
            Bookmark b = new Bookmark();
            b.setUserId(userId);
            b.setOpportunityId(id);
            bookmarks.save(b);
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(new BookmarkResponse(true));
    }

    @DeleteMapping("/{id}/bookmark")
    @Transactional
    public ResponseEntity<Void> removeBookmark(@PathVariable Long id, @AuthenticationPrincipal Long userId) {
        bookmarks.deleteByUserIdAndOpportunityId(userId, id);
        return ResponseEntity.noContent().build();
    }
}