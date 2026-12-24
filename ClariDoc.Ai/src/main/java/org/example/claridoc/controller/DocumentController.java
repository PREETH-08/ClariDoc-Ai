package org.example.claridoc.controller;

import org.example.claridoc.dto.Dtos.*;
import org.example.claridoc.entity.Document;
import org.example.claridoc.entity.Task;
import org.example.claridoc.repository.DocumentRepository;
import org.example.claridoc.repository.TaskRepository;
import org.example.claridoc.service.AiService;
import org.example.claridoc.service.ExtractionService;
import org.example.claridoc.service.FileStorage;
import org.example.claridoc.service.DocumentDeletionService;
import org.example.claridoc.util.Utils;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {

    private static final Map<String, String> ALLOWED = Map.of(
            "application/pdf", ".pdf",
            "image/jpeg", ".jpg",
            "image/png", ".png");

    private final DocumentRepository docs;
    private final TaskRepository tasks;
    private final DocumentDeletionService deletion;
    private final FileStorage storage;
    private final ExtractionService extraction;
    private final AiService ai;
    private final ObjectMapper mapper;

    /** Upload: save, extract text, analyse with AI, and create deadline tasks automatically. */
    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentResponse> upload(@RequestParam("file") MultipartFile file,
                                                   @AuthenticationPrincipal Long userId) throws IOException {
        String ext = ALLOWED.get(file.getContentType());
        if (ext == null) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "Only PDF, JPG and PNG files are supported");
        }
        if (!hasExpectedSignature(file, ext)) {
            throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                    "The file contents do not match a supported PDF, JPG or PNG format");
        }

        Path path = storage.newPath(userId, ext);
        file.transferTo(path);

        String text;
        try {
            text = extraction.extractText(path, ext);
        } catch (Exception e) {
            storage.delete(path);
            String message = e.getMessage();
            if (message == null || (!message.contains("OCR language data") && !message.contains("Tesseract OCR"))) {
                message = "Could not read this file. Check that it is a valid, unencrypted PDF or image.";
            }
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, message);
        }

        Document doc = new Document();
        doc.setUserId(userId);
        String originalName = safeFilename(file.getOriginalFilename());
        doc.setFilename(Utils.truncate(originalName, 255));
        doc.setFilePath(path.toString());
        doc.setMimeType(file.getContentType());
        doc.setText(text);

        // If the AI is down, the file is still saved
        JsonNode analysis;
        try {
            analysis = ai.analyse(text);
        } catch (RuntimeException e) {
            analysis = mapper.createObjectNode();
        }
        doc.setDocType(Utils.str(analysis, "doc_type", null));
        doc.setAnalysis(analysis.toString());
        docs.save(doc);

        // Document-to-action: turn each deadline into a task
        for (JsonNode d : analysis.path("deadlines")) {
            Task task = new Task();
            task.setUserId(userId);
            task.setDocumentId(doc.getId());
            task.setTitle(Utils.truncate("Deadline: " + Utils.str(d, "title", "Untitled"), 200));
            task.setDueDate(parseDate(Utils.str(d, "date", null)));
            tasks.save(task);
        }

        return ResponseEntity.status(HttpStatus.CREATED).body(DocumentResponse.from(doc));
    }

    @GetMapping
    public List<DocumentResponse> list(@RequestParam(required = false) String q,
                                       @RequestParam(required = false) String folder,
                                       @AuthenticationPrincipal Long userId) {
        return docs.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(d -> q == null || d.getFilename().toLowerCase().contains(q.toLowerCase()))
                .filter(d -> folder == null || folder.equals(d.getFolder()))
                .map(DocumentResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    public DocumentDetail get(@PathVariable Long id, @AuthenticationPrincipal Long userId) {
        Document d = docs.owned(id, userId);
        return new DocumentDetail(d.getId(), d.getFilename(), d.getFolder(), d.getDocType(),
                d.getCreatedAt(), Utils.analysisOf(mapper, d), d.getText());
    }

    @GetMapping("/{id}/file")
    public ResponseEntity<Resource> download(@PathVariable Long id, @AuthenticationPrincipal Long userId) {
        Document d = docs.owned(id, userId);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(d.getMimeType()))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(d.getFilename()).build().toString())
                .body(new FileSystemResource(d.getFilePath()));
    }

    @PatchMapping("/{id}")
    public DocumentResponse update(@PathVariable Long id, @RequestBody DocumentUpdate req,
                                   @AuthenticationPrincipal Long userId) {
        Document d = docs.owned(id, userId);
        if (req.filename() != null) d.setFilename(req.filename());
        if (req.folder() != null) d.setFolder(req.folder());
        docs.save(d);
        return DocumentResponse.from(d);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id, @AuthenticationPrincipal Long userId) {
        Path file = deletion.deleteOwned(id, userId);
        storage.delete(file);
        return ResponseEntity.noContent().build();
    }

    private static java.time.LocalDateTime parseDate(String value) {
        if (value == null) return null;
        try {
            return LocalDate.parse(value.trim()).atStartOfDay();
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static boolean hasExpectedSignature(MultipartFile file, String extension) throws IOException {
        byte[] bytes;
        try (var input = file.getInputStream()) {
            bytes = input.readNBytes(8);
        }
        if (".pdf".equals(extension)) return bytes.length >= 5 && bytes[0] == '%'
                && bytes[1] == 'P' && bytes[2] == 'D' && bytes[3] == 'F' && bytes[4] == '-';
        if (".jpg".equals(extension)) return bytes.length >= 3
                && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff;
        return bytes.length >= 8 && (bytes[0] & 0xff) == 0x89 && bytes[1] == 'P'
                && bytes[2] == 'N' && bytes[3] == 'G' && (bytes[4] & 0xff) == 0x0d
                && (bytes[5] & 0xff) == 0x0a && (bytes[6] & 0xff) == 0x1a && (bytes[7] & 0xff) == 0x0a;
    }

    private static String safeFilename(String supplied) {
        if (supplied == null || supplied.isBlank()) return "document";
        String name = supplied.replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "_").trim();
        return name.isBlank() || ".".equals(name) || "..".equals(name) ? "document" : name;
    }
}
