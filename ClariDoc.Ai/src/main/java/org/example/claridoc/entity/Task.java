package org.example.claridoc.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "tasks")
@Getter @Setter @NoArgsConstructor
public class Task {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    private Long documentId;

    @Column(nullable = false, length = 200)
    private String title;

    private LocalDateTime dueDate;
    private LocalDateTime remindAt;
    private boolean done = false;
    private LocalDateTime createdAt = LocalDateTime.now();
}