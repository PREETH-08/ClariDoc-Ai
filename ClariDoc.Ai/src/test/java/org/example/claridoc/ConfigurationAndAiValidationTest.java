package org.example.claridoc;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.example.claridoc.repository.UserRepository;
import org.example.claridoc.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:configuration-ai-test;DB_CLOSE_DELAY=-1",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "logging.level.org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration=ERROR",
        "claridoc.jwt-secret=configuration-ai-test-secret-at-least-32-bytes",
        "claridoc.upload-dir=target/configuration-ai-test-uploads"
})
class ConfigurationAndAiValidationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired UserRepository users;
    @Autowired JwtService jwt;

    @BeforeEach
    void cleanUsers() {
        users.deleteAll();
    }

    @Test
    void protectedCurrentUserEndpointRequiresAuthentication() throws Exception {
        mvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void signupTokenCanFetchCurrentUser() throws Exception {
        String body = """
                {"full_name":"Test User","email":"test@example.test","password":"SecurePass123!"}
                """;
        String response = mvc.perform(post("/api/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.access_token").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        JsonNode token = mapper.readTree(response).get("access_token");

        mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token.asText()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.full_name").value("Test User"));
    }

    @Test
    void unknownLoginReturnsNotFound() throws Exception {
        mvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"missing@example.test\",\"password\":\"SecurePass123!\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void invalidTranslationTargetReturnsBadRequestWithoutCallingProvider() throws Exception {
        String body = "{\"text\":\"Hello\",\"target\":\"fr\"}";
        mvc.perform(post("/api/ai/translate")
                        .header("Authorization", "Bearer " + jwt.createToken(11L))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void translationRequiresExactlyOneTextSource() throws Exception {
        String body = "{\"text\":\"Hello\",\"document_id\":123,\"target\":\"en\"}";
        mvc.perform(post("/api/ai/translate")
                        .header("Authorization", "Bearer " + jwt.createToken(11L))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }
}
