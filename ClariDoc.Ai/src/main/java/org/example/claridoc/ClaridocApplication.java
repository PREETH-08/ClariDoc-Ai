package org.example.claridoc;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

@SpringBootApplication
public class ClaridocApplication {
    public static void main(String[] args) throws IOException {
        configurePdfBoxFontCache();
        SpringApplication.run(ClaridocApplication.class, args);
    }

    private static void configurePdfBoxFontCache() throws IOException {
        if (System.getProperty("pdfbox.fontcache") != null) return;
        String configured = System.getenv("PDFBOX_FONT_CACHE");
        if (configured == null || configured.isBlank()) configured = System.getProperty("java.io.tmpdir");
        if (configured == null || configured.isBlank()) return;

        Path directory = Path.of(configured).toAbsolutePath().normalize();
        Files.createDirectories(directory);
        System.setProperty("pdfbox.fontcache", directory.toString());
    }
}
