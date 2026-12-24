package org.example.claridoc.service;

import org.example.claridoc.util.Utils;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class AiService {

    private static final String ANALYSIS_PROMPT = """
            You analyse official and personal documents for students and citizens.
            Return ONLY a JSON object with these keys:
            doc_type (string), summary (plain language string), key_points (list of strings),
            requirements (list of strings), eligibility (string), required_documents (list of strings),
            deadlines (list of objects with "title" and "date" in YYYY-MM-DD format; empty list if none),
            people_names (list of strings), amounts (list of strings), key_dates (list of strings).
            """;

    private static final String CHAT_SYSTEM = """
            You are Clari, a personal document assistant. Answer ONLY from the document text provided.
            Explain in simple language. When you use information, cite the page like (Page 2).
            If the answer is not in the document, say so clearly. Do not invent eligibility rules.
            """;

    private static final String FORM_SYSTEM = """
            Identify the fields in this application form. For each field suggest a value from the PROFILE,
            or set suggested_value to null if the profile does not contain it. Never guess.
            Return ONLY JSON: {"fields": [{"label": string, "suggested_value": string or null, "source": string or null}]}
            """;

    private final LlmService llm;

    public AiService(LlmService llm) {
        this.llm = llm;
    }

    public JsonNode analyse(String text) {
        return llm.askJson(List.of(
                msg("system", ANALYSIS_PROMPT),
                msg("user", Utils.truncate(text, 15000))));
    }

    public String answer(String question, String context, List<Map<String, String>> history) {
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(msg("system", CHAT_SYSTEM));
        messages.add(msg("system", "DOCUMENT:\n" + Utils.truncate(context, 12000)));
        messages.addAll(history);
        messages.add(msg("user", question));
        return llm.ask(messages, false);
    }

    public String translate(String text, String target, boolean simplify) {
        String lang = "ta".equals(target) ? "Tamil" : "English";
        String task = "Translate the following into " + lang
                + ". Keep names, dates, numbers and amounts exactly."
                + (simplify ? " Use simple words and short sentences." : "");
        return llm.ask(List.of(
                msg("system", "You translate official documents accurately. Preserve meaning and all important details."),
                msg("user", task + "\n\n" + Utils.truncate(text, 12000))), false);
    }

    public JsonNode fillForm(String formText, String profile) {
        return llm.askJson(List.of(
                msg("system", FORM_SYSTEM),
                msg("user", "PROFILE:\n" + profile + "\n\nFORM:\n" + Utils.truncate(formText, 12000))));
    }

    public String compareReport(String textA, String textB) {
        return llm.ask(List.of(
                msg("system", "Compare two versions of a document. Explain in simple language what was added, "
                        + "removed or changed, especially deadlines, eligibility, fees and requirements. "
                        + "Use short bullet points."),
                msg("user", "VERSION A:\n" + Utils.truncate(textA, 7000)
                        + "\n\nVERSION B:\n" + Utils.truncate(textB, 7000))), false);
    }

    static Map<String, String> msg(String role, String content) {
        return Map.of("role", role, "content", content);
    }
}