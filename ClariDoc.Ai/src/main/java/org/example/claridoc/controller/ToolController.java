package org.example.claridoc.controller;

import org.example.claridoc.dto.Dtos.*;
import org.example.claridoc.entity.Document;
import org.example.claridoc.repository.DocumentRepository;
import org.example.claridoc.service.ExtractionService;
import org.example.claridoc.service.FileStorage;
import org.example.claridoc.service.PdfToolService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import jakarta.validation.Valid;

import java.io.IOException;
import java.nio.file.Path;
import java.util.List;

@RestController
@RequestMapping("/api/tools")
@RequiredArgsConstructor
public class ToolController {

    private final DocumentRepository docs;
    private final FileStorage storage;
    private final PdfToolService pdf;
    private final ExtractionService extraction;

    @PostMapping("/merge")
    public ResponseEntity<DocumentResponse> merge(@Valid @RequestBody DocIdsRequest req,
                                                  @AuthenticationPrincipal Long userId) throws Exception {
        List<Document> list = req.documentIds().stream().map(id -> docs.owned(id, userId)).toList();
        if (list.size() < 2 || list.stream().anyMatch(d -> !"application/pdf".equals(d.getMimeType()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Merge needs at least two PDF documents");
        }
        Path out = storage.newPath(userId, ".pdf");
        pdf.merge(list.stream().map(d -> Path.of(d.getFilePath())).toList(), out);
        return created(saveResult(userId, out, "merged.pdf"));
    }

    @PostMapping("/split")
    public ResponseEntity<DocumentResponse> split(@Valid @RequestBody SplitRequest req,
                                                  @AuthenticationPrincipal Long userId) throws Exception {
        Document doc = docs.owned(req.documentId(), userId);
        requirePdf(doc, "Split works on PDF files only");
        if (req.pageFrom() > req.pageTo() || req.pageTo() > pdf.pageCount(Path.of(doc.getFilePath()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a valid page range within this PDF");
        }
        Path out = storage.newPath(userId, ".pdf");
        pdf.split(Path.of(doc.getFilePath()), req.pageFrom(), req.pageTo(), out);
        return created(saveResult(userId, out,
                doc.getFilename() + "-pages-" + req.pageFrom() + "-" + req.pageTo() + ".pdf"));
    }

    @PostMapping("/compress/{documentId}")
    public ResponseEntity<DocumentResponse> compress(@PathVariable Long documentId,
                                                     @AuthenticationPrincipal Long userId) throws Exception {
        Document doc = docs.owned(documentId, userId);
        requirePdf(doc, "Compress works on PDF files only");
        Path out = storage.newPath(userId, ".pdf");
        pdf.compress(Path.of(doc.getFilePath()), out);
        return created(saveResult(userId, out, "compressed-" + doc.getFilename()));
    }

    @PostMapping("/image-to-pdf")
    public ResponseEntity<DocumentResponse> imageToPdf(@Valid @RequestBody DocIdsRequest req,
                                                       @AuthenticationPrincipal Long userId) throws Exception {
        List<Document> list = req.documentIds().stream().map(id -> docs.owned(id, userId)).toList();
        if (list.stream().anyMatch(d -> !"image/jpeg".equals(d.getMimeType())
                && !"image/png".equals(d.getMimeType()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only JPG and PNG images can be converted");
        }
        Path out = storage.newPath(userId, ".pdf");
        pdf.imagesToPdf(list.stream().map(d -> Path.of(d.getFilePath())).toList(), out);
        return created(saveResult(userId, out, "images.pdf"));
    }

    // ---------- helpers ----------

    private static void requirePdf(Document doc, String message) {
        if (!"application/pdf".equals(doc.getMimeType())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
    }

    /** Stores the generated PDF as a new document in My Documents. */
    private Document saveResult(Long userId, Path path, String name) throws Exception {
        Document doc = new Document();
        doc.setUserId(userId);
        doc.setFilename(name);
        doc.setFilePath(path.toString());
        doc.setMimeType("application/pdf");
        doc.setText(extraction.extractText(path, ".pdf"));
        return docs.save(doc);
    }

    private static ResponseEntity<DocumentResponse> created(Document doc) {
        return ResponseEntity.status(HttpStatus.CREATED).body(DocumentResponse.from(doc));
    }
}
