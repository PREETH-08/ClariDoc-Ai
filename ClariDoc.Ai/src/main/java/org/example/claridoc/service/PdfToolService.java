package org.example.claridoc.service;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.io.IOUtils;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.pdfwriter.compress.CompressParameters;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.IOException;
import java.nio.file.Path;
import java.util.List;

@Service
public class PdfToolService {

    public int pageCount(Path in) throws IOException {
        try (PDDocument doc = Loader.loadPDF(in.toFile())) {
            return doc.getNumberOfPages();
        }
    }

    public void merge(List<Path> inputs, Path out) throws IOException {
        PDFMergerUtility merger = new PDFMergerUtility();
        for (Path p : inputs) merger.addSource(p.toFile());
        merger.setDestinationFileName(out.toString());
        merger.mergeDocuments(IOUtils.createMemoryOnlyStreamCache());
    }

    /** Keeps pages from..to (1-based, inclusive) and removes the rest. */
    public void split(Path in, int from, int to, Path out) throws IOException {
        try (PDDocument doc = Loader.loadPDF(in.toFile())) {
            if (from < 1 || to < from || to > doc.getNumberOfPages()) {
                throw new IllegalArgumentException("Page range must be within the PDF and start before it ends.");
            }
            for (int i = doc.getNumberOfPages() - 1; i >= 0; i--) {
                if (i < from - 1 || i > to - 1) doc.removePage(i);
            }
            doc.save(out.toFile());
        }
    }

    /** Lossless structure cleanup. Heavy image compression needs extra tools. */
    public void compress(Path in, Path out) throws IOException {
        try (PDDocument doc = Loader.loadPDF(in.toFile())) {
            doc.save(out.toFile(), CompressParameters.DEFAULT_COMPRESSION);
        }
    }

    public void imagesToPdf(List<Path> images, Path out) throws IOException {
        try (PDDocument doc = new PDDocument()) {
            for (Path p : images) {
                BufferedImage img = ImageIO.read(p.toFile());
                PDPage page = new PDPage(new PDRectangle(img.getWidth(), img.getHeight()));
                doc.addPage(page);
                PDImageXObject pdImage = LosslessFactory.createFromImage(doc, img);
                try (PDPageContentStream content = new PDPageContentStream(doc, page)) {
                    content.drawImage(pdImage, 0, 0, img.getWidth(), img.getHeight());
                }
            }
            doc.save(out.toFile());
        }
    }
}
