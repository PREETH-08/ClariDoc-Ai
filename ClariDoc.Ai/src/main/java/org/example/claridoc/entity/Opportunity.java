package org.example.claridoc.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "opportunities")
@Getter @Setter @NoArgsConstructor
public class Opportunity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    private String kind;           // scholarship, internship, job, hackathon, scheme
    private String organization;
    private LocalDateTime deadline;

    @Column(length = 2000)
    private String eligibility;

    @Column(length = 2000)
    private String requiredDocuments;

    private String link;           // official application link

    @Column(length = 300)
    private String tags;           // comma separated, used for recommendations
}