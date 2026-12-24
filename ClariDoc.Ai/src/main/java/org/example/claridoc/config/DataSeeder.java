package org.example.claridoc.config;

import org.example.claridoc.entity.Opportunity;
import org.example.claridoc.repository.OpportunityRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final OpportunityRepository opportunities;

    @Override
    public void run(String... args) {
        if (opportunities.count() > 0) return;

        opportunities.save(opp("SAMPLE: Merit Scholarship", "scholarship", "Example Foundation",
                "Students with 75%+ marks", "Marksheet, ID proof, income certificate",
                "https://example.com", "scholarship,students,merit"));
        opportunities.save(opp("SAMPLE: Summer Internship", "internship", "Example Tech",
                "Final year engineering students", "Resume, college ID",
                "https://example.com", "internship,coding,engineering"));
    }

    private Opportunity opp(String title, String kind, String org, String eligibility,
                            String docs, String link, String tags) {
        Opportunity o = new Opportunity();
        o.setTitle(title);
        o.setKind(kind);
        o.setOrganization(org);
        o.setEligibility(eligibility);
        o.setRequiredDocuments(docs);
        o.setLink(link);
        o.setTags(tags);
        return o;
    }
}