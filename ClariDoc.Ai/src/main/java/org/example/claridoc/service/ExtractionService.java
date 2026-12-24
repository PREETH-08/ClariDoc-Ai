package org.example.claridoc.service;

import net.sourceforge.tess4j.Tesseract;
import net.sourceforge.tess4j.TesseractException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.List;

@Service
public class ExtractionService {

    private final String lang;
    private final String datapath;

    public ExtractionService(@Value("${claridoc.ocr.lang}") String lang,
                             @Value("${claridoc.ocr.datapath}") String datapath) {
        this.lang = lang;
        this.datapath = datapath;
    }

    /** Returns text with "--- Page N ---" markers so answers can cite pages. */
    public String extractText(Path path, String ext) throws IOException, TesseractException {
        List<String> pages = new ArrayList<>();

        if (".pdf".equals(ext)) {
            try (PDDocument pdf = Loader.loadPDF(path.toFile())) {
                int count = pdf.getNumberOfPages();
                PDFTextStripper stripper = new PDFTextStripper();
                for (int i = 1; i <= count; i++) {
                    stripper.setStartPage(i);
                    stripper.setEndPage(i);
                    pages.add(stripper.getText(pdf));
                }

                int chars = pages.stream().mapToInt(p -> p.strip().length()).sum();
                if (chars < 50 && hasOcrLanguageData()) { // OCR only when its language data is installed
                    pages.clear();
                    PDFRenderer renderer = new PDFRenderer(pdf);
                    for (int i = 0; i < count; i++) {
                        pages.add(ocr(renderer.renderImageWithDPI(i, 200)));
                    }
                }
            }
        } else {
            if (!hasOcrLanguageData()) {
                throw new IOException("OCR language data is unavailable. Install Tesseract language files and set TESSDATA_PATH.");
            }
            BufferedImage image = ImageIO.read(path.toFile());
            if (image == null) throw new IOException("The image could not be decoded.");
            pages.add(ocr(image));
        }

        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < pages.size(); i++) {
            sb.append("--- Page ").append(i + 1).append(" ---\n")
                    .append(pages.get(i)).append("\n");
        }
        return sb.toString();
    }

    private String ocr(BufferedImage image) throws TesseractException {
        Tesseract tesseract = new Tesseract();
        tesseract.setLanguage(lang);          // "eng", or "eng+tam" after installing Tamil data
        if (!datapath.isBlank()) tesseract.setDatapath(datapath);
        try {
            return tesseract.doOCR(image);
        } catch (LinkageError nativeFailure) {
            throw new IllegalStateException("Tesseract OCR could not start. Check the Tesseract installation and TESSDATA_PATH.", nativeFailure);
        }
    }

    private boolean hasOcrLanguageData() {
        String directory = datapath;
        if (directory.isBlank()) directory = System.getenv("TESSDATA_PREFIX");
        Path root = directory == null || directory.isBlank()
                ? Paths.get(".").toAbsolutePath().normalize()
                : Paths.get(directory).toAbsolutePath().normalize();
        for (String language : lang.split("\\+")) {
            if (!Files.isRegularFile(root.resolve(language + ".traineddata"))) return false;
        }
        return true;
    }
}
