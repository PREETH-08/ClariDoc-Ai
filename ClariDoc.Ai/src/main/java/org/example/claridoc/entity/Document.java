package org.example.claridoc.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "documents")
@Getter @Setter @NoArgsConstructor
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false, length = 255)
    private String filename;

    @Column(nullable = false, length = 500)
    private String filePath;

    private String mimeType;

    private String folder = "Unsorted";

    private String docType;

    @Lob
    private String text;        // extracted text with "--- Page N ---" markers

    @Lob
    private String analysis;    // JSON string from the AI analyser

    private LocalDateTime createdAt = LocalDateTime.now();
}