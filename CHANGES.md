# Changes

## Task 3: Ownership and data integrity

- `ClariDoc.Ai/src/main/java/org/example/claridoc/controller/TaskController.java` â€” checks an optional task `documentId` using the user-scoped document lookup before saving.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/controller/DocumentController.java` â€” delegates deletion to the transactional deletion service and removes the stored file after the database operation returns successfully.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/service/DocumentDeletionService.java` â€” deletes the owned document and that user's related tasks and chat messages in one transaction.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/repository/TaskRepository.java` and `ChatMessageRepository.java` â€” add user-and-document-scoped child deletion methods.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/repository/DocumentRepository.java` â€” gives missing or foreign documents a clear 404 message.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/entity/Bookmark.java` â€” adds a unique constraint on `(userId, opportunityId)`.
- `ClariDoc.Ai/src/test/java/org/example/claridoc/OwnershipAndIntegrityTest.java` â€” adds four Spring Boot tests using an isolated in-memory H2 database.
- `TEST_REPORT.md` â€” retains the six user-reported Task 2 PASS results and records Task 3 compile/test outcomes, duplicate-data limitation, and manual PowerShell checks.

The existing file-based database was not accessible, and its files were not read or modified. No duplicate bookmark rows could be verified or removed in that database; the report records 0 removed and explains the check still needed.

## Task 4: Upload and file safety

- ClariDoc.Ai/src/main/java/org/example/claridoc/controller/DocumentController.java - sanitizes uploaded original filenames by removing path components for both slash styles and replacing control characters before storing the display name.
- ClariDoc.Ai/src/main/java/org/example/claridoc/service/FileStorage.java - rejects invalid user IDs and unsupported extensions when creating upload paths; deletion now normalizes and confines the target to the configured upload root.
- Runtime upload checks are recorded as PASS in `TEST_REPORT.md`. The backend was not started or restarted during this task.

## Task 5: AI features

- `ClariDoc.Ai/src/main/java/org/example/claridoc/dto/Dtos.java` - limits supplied translation text to 12,000 characters and accepts only `ta` or `en` as an explicit target.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/controller/AiController.java` - validates translation request fields and requires exactly one source: an owned document or non-empty text.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/service/LlmService.java` - returns a stable provider failure message instead of exposing provider exception contents to API clients.
- User-reported AI chat and translation-target checks are PASS in `TEST_REPORT.md`. The backend was restarted by the user for those checks; it was not started or restarted during the subsequent Task 6 work.

## Task 6: Configuration and safety

- `ClariDoc.Ai/src/main/resources/application-prod.properties` - production error responses omit exception messages, stack traces, and binding details.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/config/SecurityConfig.java` - rejects the unrestricted `*` CORS origin pattern when the `prod` profile is active.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/security/JwtService.java` - rejects non-positive JWT lifetimes during startup.
- User-reported configuration runtime checks are PASS in `TEST_REPORT.md`. The backend was not started or restarted during this task.


## Task 7: Frontend connection (no visual changes)

- `stitch_claridoc_ai_design_system/js/api.js` - supports `window.CLARIDOC_API_BASE` with the localhost API fallback and keeps the existing cannot-reach-server message.
- `stitch_claridoc_ai_design_system/js/auth.js` - uses the existing login error area, keeps the Google button and gives its requested notice. Existing password and terms checks and token-before-redirect behavior remain active.
- `stitch_claridoc_ai_design_system/js/dashboard.js` - shows a visible message when dashboard requests fail, displays upload status beside the upload bar, supports button and drag/drop uploads, resets file input after selection, and fills `#user-name` with the first name.
- `stitch_claridoc_ai_design_system/home.html/code.html` - adds the `user-name` and upload status IDs without changing styles.
- `stitch_claridoc_ai_design_system/index.html/code.html` - sends landing actions to signup/login and opens the demo video in a dialog or displays `Video not found`.
- `TEST_REPORT.md` - records all user-reported browser checks as PASS, including logout redirect and offline dashboard error feedback.
- Existing signup page fields already had all required IDs. Existing relative paths were checked against the files on disk and resolve correctly; no path rename or correction was needed.
- No CSS, colors, layout, fonts, spacing, mobile pages, or Java files were changed.

## Task 8: Privacy and terms text

- `stitch_claridoc_ai_design_system/privacy.html` - replaces the fragment with a complete privacy page describing account/document data, local storage defaults, Groq processing, deletion limits, session storage, and third-party page resources.
- `stitch_claridoc_ai_design_system/terms.html` - expands the existing terms copy with AI-result limitations, account/document responsibilities, deletion behavior, and service availability.
- No visual styles or layout classes were changed on either page.

## Task 9: Documentation

- `README.md` - documents project structure, setup, environment variables, production profile, frontend serving, API areas, privacy facts, and test command.

## Task 10: Tests

- `ClariDoc.Ai/src/test/java/org/example/claridoc/ConfigurationAndAiValidationTest.java` - adds five in-memory MockMvc tests for auth, signup/current-user access, unknown login, and AI translation validation.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/config/SecurityConfig.java` - makes only signup and login public under `/api/auth`; `/api/auth/me` now requires authentication.
- `ClariDoc.Ai/src/main/java/org/example/claridoc/controller/AiController.java` and `ClariDoc.Ai/src/main/java/org/example/claridoc/dto/Dtos.java` - validate unsupported translation targets as HTTP 400, matching the reported request behavior.
- `TEST_REPORT.md` - marks all user-reported Task 7 browser checks PASS and records Task 8-10 outcomes.
- Test run: `mvn -Dmaven.repo.local="C:/Users/USER/.m2/repository" test` passed (9 tests, 0 failures, 0 errors), with both test classes using H2 in-memory databases. The backend was not started or restarted.
