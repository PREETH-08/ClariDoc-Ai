package org.example.claridoc.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

@Service
public class FileStorage {

    private final Path root;

    public FileStorage(@Value("${claridoc.upload-dir}") String dir) {
        this.root = Paths.get(dir).toAbsolutePath().normalize();
    }

    /** Creates a unique file path for this user, e.g. uploads/3/abc123.pdf */
    public Path newPath(Long userId, String ext) throws IOException {
        if (userId == null || userId <= 0 || ext == null || !ext.matches("\\.(pdf|jpg|png)")) {
            throw new IllegalArgumentException("Invalid upload path parameters");
        }
        Path dir = root.resolve(String.valueOf(userId));
        Files.createDirectories(dir);
        return dir.resolve(UUID.randomUUID().toString().replace("-", "") + ext);
    }

    public void delete(Path path) {
        if (path == null || !path.toAbsolutePath().normalize().startsWith(root)) return;
        try {
            Files.deleteIfExists(path.toAbsolutePath().normalize());
        } catch (IOException ignored) {
            // file already gone or locked, nothing else to do
        }
    }
}
