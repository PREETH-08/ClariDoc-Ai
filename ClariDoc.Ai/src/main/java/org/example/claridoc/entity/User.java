package org.example.claridoc.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter @Setter @NoArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String fullName;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    private String phone;

    @Column(length = 300)
    private String interests;   // comma separated, e.g. "scholarship,internship"

    @Column(nullable = false)
    private String hashedPassword;

    private LocalDateTime createdAt = LocalDateTime.now();
}