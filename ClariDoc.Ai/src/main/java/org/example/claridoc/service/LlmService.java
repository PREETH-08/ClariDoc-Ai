package org.example.claridoc.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class LlmService {

    private final RestClient client;
    private final ObjectMapper mapper;
    private final String apiKey;
    private final String model;

    public LlmService(ObjectMapper mapper,
                      @Value("${claridoc.groq.api-key}") String apiKey,
                      @Value("${claridoc.groq.model}") String model) {
        this.client = RestClient.builder().baseUrl("https://api.groq.com/openai/v1").build();
        this.mapper = mapper;
        this.apiKey = apiKey;
        this.model = model;
    }

    public String ask(List<Map<String, String>> messages, boolean jsonMode) {
        if (apiKey.isBlank()) {
            throw new AiException("AI is not configured. Set GROQ_API_KEY first.");
        }
        Map<String, Object> body = new HashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("temperature", 0.2);
        if (jsonMode) body.put("response_format", Map.of("type", "json_object"));

        try {
            JsonNode root = client.post()
                    .uri("/chat/completions")
                    .header("Authorization", "Bearer " + apiKey)
                    .body(body)
                    .retrieve()
                    .body(JsonNode.class);
            return root.at("/choices/0/message/content").asText();
        } catch (RestClientException e) {
            throw new AiException("AI provider request failed. Please try again later.");
        }
    }

    public JsonNode askJson(List<Map<String, String>> messages) {
        try {
            return mapper.readTree(ask(messages, true));
        } catch (JsonProcessingException e) {
            throw new AiException("AI returned invalid JSON");
        }
    }
}
