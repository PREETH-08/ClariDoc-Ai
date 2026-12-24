# Test Report

## Task 2: Authentication â€” COMPLETE

Checks were run by the user in PowerShell against the running backend. All six checks passed:

| Step | Action | Actual result | Status |
|---|---|---|---|
| 1 | Sign up with a new email | Signup succeeded with an access token. | PASS |
| 2 | Sign up again with the same email | HTTP 409, `Email already registered`. | PASS |
| 3 | Log in with an unknown email | HTTP 404, `No account found with this email`. | PASS |
| 4 | Log in with the right email and a wrong password | HTTP 401, `Wrong password`. | PASS |
| 5 | Log in with the correct credentials | Login succeeded and returned an access token. | PASS |
| 6 | Request `/api/auth/me` with the access token | Returned the user's details. | PASS |

No token value is recorded in this report.

## Task 3: Ownership and data integrity - COMPLETE


| Check | Action | Actual result | Status |
|---|---|---|---|
| 1 | Compile backend | `mvn -q -Dmaven.repo.local="C:\Users\USER\.m2\repository" clean compile` completed successfully. | PASS |
| 2 | Test task document ownership | In-memory Spring Boot test tried a foreign user's document and a missing document; both returned 404 and no task was created. | PASS |
| 3 | Test document ownership | In-memory Spring Boot test tried fetch, download, and delete as another user; all returned 404 and the document remained. | PASS |
| 4 | Test document deletion cleanup | In-memory test confirmed the document and the caller's linked tasks/messages were deleted; another user's linked records remained. Missing stored file did not fail deletion. | PASS |
| 5 | Test bookmark uniqueness | In-memory H2 rejected a second row with the same user and opportunity pair. | PASS |
| 6 | Run offline tests | `mvn -q -Dmaven.repo.local="C:\Users\USER\.m2\repository" test` completed successfully (4 tests, 0 failures). | PASS |
| 7 | Restart backend with Task 3 changes and check health | User reported `ClaridocApplication` started with no errors; `GET http://localhost:8000/api/health` returned `[{"status":"ok"}]`. | PASS |

**Existing bookmark data:** the user checked a copy of the database. The duplicate query returned **0 rows**; **0 rows removed**. The user deleted the temporary `data-check-copy`. The existing data is confirmed duplicate-free, so the unique constraint is safe to apply.

## Task 3 manual cross-user checks - COMPLETE

The earlier run that used a blank document ID is **SUPERSEDED**. The user reran the checks in PowerShell with Alice's valid numeric document ID:

| Check | Actual result | Status |
|---|---|---|
| Bob fetches Alice's document | HTTP 404 | PASS |
| Bob downloads Alice's document | HTTP 404 | PASS |
| Bob deletes Alice's document | HTTP 404 | PASS |
| Bob creates a task referencing Alice's document | HTTP 404 | PASS |
| Alice fetches her own document | HTTP 200 | PASS |
| Alice deletes her own document | HTTP 204 | PASS |
| Alice fetches the document after deletion | HTTP 404 | PASS |

## Task 4: Upload and file safety - COMPLETE

Implementation changes are recorded in `CHANGES.md`. The user restarted the backend and ran these upload checks in PowerShell:

| Check | Actual result | Status |
|---|---|---|
| Upload valid PDF | HTTP 201 | PASS |
| Upload text file | HTTP 415 | PASS |
| Upload oversized PDF | HTTP 413 | PASS |

## Task 5: AI features - COMPLETE

Translation request validation and AI provider error handling were tightened; see `CHANGES.md`. The user reported:

| Check | Actual result | Status |
|---|---|---|
| Chat with an owned document, using `openai/gpt-oss-120b` | HTTP 200 with a valid answer | PASS |
| Translation request with an invalid target | HTTP 400 | PASS |

## Task 6: Configuration and safety - COMPLETE

Production error responses now suppress internal messages and stack traces. Configuration safety changes are recorded in `CHANGES.md`. The user reported these runtime checks against the running backend:

| Check | Actual result | Status |
|---|---|---|
| Signup | Returned an access token; token value omitted | PASS |
| Request without a token | HTTP 401 | PASS |
| Login with an unknown email | HTTP 404, `No account found` | PASS |

## Task 7: Frontend connection - COMPLETE

Implementation changes are recorded in `CHANGES.md`. The user completed the browser checks and reported all passed:

| Browser check | Actual result | Status |
|---|---|---|
| Landing **Get Started** and **Sign up** open signup; **Log in** opens login | Expected pages opened | PASS |
| Walkthrough button/play button | Demo opened in overlay or “Video not found” appeared when unavailable | PASS |
| Signup rejects mismatched passwords and unchecked terms | Error shown and signup stayed open | PASS |
| Google button | Showed “Google sign-in is coming soon. Please use the form for now.” | PASS |
| Valid signup | Token stored before redirect to home | PASS |
| Login error and valid login | Error appeared in existing area; valid login stored token and opened home | PASS |
| Home identity and no-token redirect | First name appeared; absent token redirected to login | PASS |
| Logout redirect | Logout cleared the session token and redirected to login | PASS |
| Home upload via button and drag/drop | Both uploaded and showed success near the bar | PASS |
| Unsupported/oversized upload and file input reset | Error shown; selecting the same file again worked | PASS |
| Offline dashboard requests | Visible error message appeared | PASS |

## Task 8: Privacy and terms text - COMPLETE

The privacy page now describes stored account/document data, AI-provider processing, browser session-token storage, available deletion controls, and third-party frontend resources. Terms explain AI limitations and document responsibilities. See `CHANGES.md`.

## Task 9: Documentation - COMPLETE

Project setup, environment configuration, frontend serving, API areas, privacy notes, and isolated test instructions are recorded in `README.md` and `CHANGES.md`.

## Task 10: Tests - COMPLETE

Ran `mvn -Dmaven.repo.local="C:/Users/USER/.m2/repository" test` from `ClariDoc.Ai/`.

| Test class | Tests | Failures | Errors | Database |
|---|---:|---:|---:|---|
| `ConfigurationAndAiValidationTest` | 5 | 0 | 0 | H2 in-memory (`jdbc:h2:mem:configuration-ai-test`) |
| `OwnershipAndIntegrityTest` | 4 | 0 | 0 | H2 in-memory (`jdbc:h2:mem:ownership-test`) |
| **Total** | **9** | **0** | **0** | **No real `data/` folder access** |

The new tests cover protected `/api/auth/me`, signup token/current-user flow, unknown login, invalid AI translation target, and translation source validation. Testing exposed that `/api/auth/me` matched the public `/api/auth/**` route rule; public access is now limited to signup and login. Invalid translation targets now return HTTP 400 as expected. The backend was not started or restarted after these Java changes.
