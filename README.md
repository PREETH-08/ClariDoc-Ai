# ClariDoc AI

ClariDoc AI is a Spring Boot document assistant with a static HTML/JavaScript frontend. Users can upload and organize documents, extract text, generate AI summaries and deadline tasks, chat about documents, translate text, suggest form values, compare documents, and use PDF tools.

## Project layout

- `ClariDoc.Ai/` - Java 21 and Spring Boot backend.
- `stitch_claridoc_ai_design_system/` - static frontend pages and shared scripts.
- `TEST_REPORT.md` - recorded manual checks and automated test results.
- `CHANGES.md` - implementation notes by task.

## Backend setup

Requirements: Java 21 and Maven.

Set `JWT_SECRET` in the process environment to a random value of at least 32 bytes before starting the backend. Do not commit it or put it in frontend files. `GROQ_API_KEY` is needed for AI features; without it, the backend can start but AI requests return a configuration error. Optional settings include `GROQ_MODEL`, `UPLOAD_DIR`, `OCR_LANG`, and `TESSDATA_PATH`.

From `ClariDoc.Ai/`, run:

```powershell
mvn spring-boot:run
```

The default backend address is `http://localhost:8000`. The default development database is H2 at `ClariDoc.Ai/data/claridoc.mv.db`; uploads default to `ClariDoc.Ai/uploads/`. Do not remove or replace the real `data/` directory when running the application.

For production, activate the `prod` profile and provide `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `JWT_SECRET`, `UPLOAD_DIR`, and `CORS_ALLOWED_ORIGINS` through deployment configuration. The production profile validates the database schema and suppresses error details. Configure a persistent and protected database and upload location. Do not use `*` as a production CORS origin.

## Frontend

Serve `stitch_claridoc_ai_design_system/` with a static HTTP server. Open `index.html/code.html` under that server. The frontend uses `http://localhost:8000/api` unless `window.CLARIDOC_API_BASE` is defined before `js/api.js` loads. The login token is held in browser session storage for authenticated requests.

## API areas

- `/api/auth` - signup, login, and current user.
- `/api/documents` - upload, list, view, download, update, and delete owned documents.
- `/api/tasks`, `/api/opportunities`, and bookmarks - deadline and opportunity tracking.
- `/api/ai` - chat, translation, form suggestions, and document comparison.
- `/api/tools` - PDF merge, split, compression, and image-to-PDF.

Protected API calls use an `Authorization: Bearer ...` token. Keep tokens out of logs, screenshots, and support messages.

## Privacy notes

Account data, document files, extracted text, analysis, tasks, bookmarks, and chat history are stored by the configured deployment. AI operations send relevant document text to the configured Groq service. Form suggestions may also send profile fields and text from up to three other owned documents. Review the [Privacy Policy](stitch_claridoc_ai_design_system/privacy.html) and [Terms of Service](stitch_claridoc_ai_design_system/terms.html) before using the service with sensitive documents.

## Tests

The automated tests use isolated H2 in-memory databases configured in their test classes. From `ClariDoc.Ai/`, run:

```powershell
mvn -Dmaven.repo.local="C:/Users/USER/.m2/repository" test
```

Do not substitute the development H2 file URL when running tests. The test configuration uses `jdbc:h2:mem:` and does not use `data/`.
