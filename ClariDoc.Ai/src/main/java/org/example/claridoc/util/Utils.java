package org.example.claridoc.util;

import org.example.claridoc.entity.Document;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import java.util.*;
import java.util.stream.Collectors;

public final class Utils {
    private Utils() {}

    /** Reads a string field from JSON, or returns the default if it is missing. */
    public static String str(JsonNode node, String key, String def) {
        JsonNode v = node.get(key);
        return (v == null || v.isNull()) ? def : v.asText(def);
    }

    /** Reads a JSON array of strings. */
    public static List<String> list(JsonNode node, String key) {
        List<String> out = new ArrayList<>();
        JsonNode v = node.get(key);
        if (v != null && v.isArray()) v.forEach(x -> out.add(x.asText()));
        return out;
    }

    public static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }

    /** "scholarship, students" becomes a lowercase set of tags. */
    public static Set<String> csv(String s) {
        if (s == null) return Set.of();
        return Arrays.stream(s.split(","))
                .map(x -> x.trim().toLowerCase())
                .filter(x -> !x.isEmpty())
                .collect(Collectors.toSet());
    }

    public static int overlap(Set<String> a, Set<String> b) {
        Set<String> copy = new HashSet<>(a);
        copy.retainAll(b);
        return copy.size();
    }

    /** Parses the stored analysis JSON. Returns an empty object if missing or broken. */
    public static JsonNode analysisOf(ObjectMapper mapper, Document doc) {
        try {
            return mapper.readTree(doc.getAnalysis() == null ? "{}" : doc.getAnalysis());
        } catch (Exception e) {
            return mapper.createObjectNode();
        }
    }
}