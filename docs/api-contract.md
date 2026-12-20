# InterviewLens AI — Shared API Contract & Governance Specification

**Document Version:** 0.2.0-phase2-draft
**Status:** LIVING CONTRACT (v1 Baseline VERIFIED + Phase 2 Expansion PROPOSED)
**Repository:** `InterviewLens-AI`
**Shared Path:** `docs/api-contract.md`

---

## 1. Project Overview & Ownership

InterviewLens AI (Adaptive AI-Based Interview and Presentation Assessment Platform) is collaboratively developed across dedicated Git branches:

* **Frontend Ownership:** Chandrashekhar M D (Branch: `frontend`, Workspace: `/frontend`)
* **Backend Ownership:** Lohith (Branch: `backend`, Workspace: `/backend`)

This document defines the shared HTTP interface boundary between the React frontend and FastAPI backend.

---

## 2. Contract Governance & Status Definitions

Every endpoint and schema section carries one explicit lifecycle status tag:

* `[STATUS: PROPOSED]` — Draft contract proposed for joint review. Non-binding; frontend may implement mock adapters and defensive HTTP wrappers targeting this shape.
* `[STATUS: AGREED]` — Reviewed and approved by both Chandrashekhar and Lohith. Ready for independent frontend and backend implementation.
* `[STATUS: VERIFIED]` — Implemented on the backend, operational locally, and validated end-to-end against frontend TypeScript types.

### Change Approval Process
1. **Proposal:** Author adds/updates specifications tagged `[STATUS: PROPOSED]`.
2. **Review & Agreement:** Partner reviews feasibility on 8 GB RAM / zero-cost stack and promotes approved contracts to `[STATUS: AGREED]`.
3. **Implementation & Verification:** Both sides implement against the agreed shape; once end-to-end tests pass cleanly, status advances to `[STATUS: VERIFIED]`.
4. **Compatibility Rule:** Existing `[STATUS: VERIFIED]` fields must remain backward-compatible (additive optional fields or nullable columns only).

---

## 3. Communication Standards & Auth Model `[STATUS: VERIFIED]`

* **Protocol:** Local REST API (`http://127.0.0.1:8000`)
* **API Version Prefix:** `/api/v1` (Configured via `VITE_API_BASE_URL`)
* **Health Route:** `GET /health` and `GET /api/v1/health`
* **Content-Type:** `application/json; charset=utf-8` (except multipart uploads using `multipart/form-data` and binary image downloads using `image/*`)
* **Authentication:** Short-lived Bearer JWT access token (`Authorization: Bearer <access_token>`) + rotating opaque refresh token (`POST /api/v1/auth/refresh`).
* **Errors:** FastAPI validation/HTTP errors (`{ "detail": ... }`) and `AppException` (`{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`).

---

## 4. Currently Implemented v1 Baseline Endpoints `[STATUS: VERIFIED]`

All endpoints below reflect the checked-out backend revision (`7c834f5d86c8e0e60dd89eb3d2458ed5668e1c21`) and active frontend `services/api/*`:

* **Health:** `GET /health`, `GET /api/v1/health` `[STATUS: VERIFIED]`
* **Auth:**
  * `POST /api/v1/auth/register` `[STATUS: VERIFIED]`
  * `POST /api/v1/auth/login` `[STATUS: VERIFIED]`
  * `POST /api/v1/auth/refresh` `[STATUS: VERIFIED]`
  * `POST /api/v1/auth/logout` `[STATUS: VERIFIED]`
  * `GET /api/v1/auth/me` `[STATUS: VERIFIED]`
* **Interviews:**
  * `POST /api/v1/interviews`, `GET /api/v1/interviews`, `GET /api/v1/interviews/{interview_id}` `[STATUS: VERIFIED]`
  * `POST /api/v1/interviews/{interview_id}/start`, `GET /api/v1/interviews/{interview_id}/questions/current`, `POST /api/v1/interviews/{interview_id}/questions/next` `[STATUS: VERIFIED]`
  * `POST /api/v1/interviews/{interview_id}/complete`, `POST /api/v1/interviews/{interview_id}/abandon`, `GET /api/v1/interviews/{interview_id}/report` `[STATUS: VERIFIED]`
  * `POST /api/v1/interviews/{interview_id}/telemetry/head-orientation`, `POST /api/v1/interviews/{interview_id}/telemetry/gestures` `[STATUS: VERIFIED]`
* **Evaluations:**
  * `POST /api/v1/evaluations/text`, `POST /api/v1/evaluations/audio/{recording_id}` `[STATUS: VERIFIED]`
  * `GET /api/v1/evaluations/interview/{interview_id}`, `GET /api/v1/evaluations/{evaluation_id}` `[STATUS: VERIFIED]`
* **Audio & Speech Mechanics:**
  * `POST /api/v1/audio/upload` (currently requires `interview_id`) `[STATUS: VERIFIED]`
  * `POST /api/v1/audio/{recording_id}/analyze`, `GET /api/v1/audio/{recording_id}`, `GET /api/v1/audio/{recording_id}/transcript`, `GET /api/v1/audio/{recording_id}/report` `[STATUS: VERIFIED]`
* **Presentations (Manual Outline Baseline):**
  * `POST /api/v1/presentations`, `GET /api/v1/presentations`, `GET /api/v1/presentations/{presentation_id}` `[STATUS: VERIFIED]`
  * `POST /api/v1/presentations/{presentation_id}/start`, `GET /api/v1/presentations/{presentation_id}/slides`, `POST /api/v1/presentations/{presentation_id}/slides/progress` `[STATUS: VERIFIED]`
  * `POST /api/v1/presentations/{presentation_id}/telemetry/head-orientation`, `POST /api/v1/presentations/{presentation_id}/telemetry/gestures` `[STATUS: VERIFIED]`
  * `POST /api/v1/presentations/{presentation_id}/complete`, `GET /api/v1/presentations/{presentation_id}/report` `[STATUS: VERIFIED]`

---

## 5. Phase 2 Expansion — Personal PPTX/PDF Deck Management & Slide Viewer `[STATUS: PROPOSED]`

All endpoints in Section 5 require `Authorization: Bearer <access_token>` and enforce strict resource ownership (`deck.user_id === current_user.id`, HTTP `403` otherwise).

### 5.0 Error Behavior & Status Codes `[STATUS: PROPOSED]`

| HTTP Status | Trigger Conditions | Expected Payload Shape |
| :--- | :--- | :--- |
| `400 Bad Request` | Corrupt/malformed PPTX ZIP or PDF binary, encrypted PPTX, invalid extension (`.ppt`/`.pptm`/unknown), zero slides, or `slide_index` out of bounds (`< 0` or `>= slide_count`). | `{ "success": false, "data": null, "error": { "code": "INVALID_DECK_FILE", "message": "..." } }` or FastAPI `{ "detail": "..." }` |
| `401 Unauthorized` | Missing, expired, or invalid Bearer access token (triggers frontend single-flight refresh). | `{ "detail": "Not authenticated" }` / `UNAUTHORIZED` |
| `403 Forbidden` | Authenticated user accesses, streams slides from, deletes, or creates a presentation from another user's deck (`deck.user_id !== current_user.id`). | `{ "success": false, "data": null, "error": { "code": "FORBIDDEN", "message": "..." } }` |
| `404 Not Found` | `deck_id` does not exist or `slide_index` / image file does not exist (`render_mode: "structured_cards"` when requesting `/image` or `/thumbnail`). | `{ "success": false, "data": null, "error": { "code": "NOT_FOUND", "message": "..." } }` |
| `413 Payload Too Large` | Uploaded `.pptx` or `.pdf` file exceeds `25 MB` (`26,214,400` bytes). | `{ "detail": "Presentation file exceeds 25 MB limit." }` |
| `422 Unprocessable Entity` | Missing required multipart `file`, invalid `title` length (`< 3` or `> 200`), invalid query params (`skip < 0`, `limit < 1` or `> 100`), or slide count `> 40`. | FastAPI `{ "detail": [{ "loc": [...], "msg": "...", "type": "..." }] }` |

### 5.1 Upload Presentation Deck `[STATUS: PROPOSED]`
* **Endpoint:** `POST /api/v1/decks/upload`
* **Content-Type:** `multipart/form-data`
* **Form Fields:**
  * `file` (required binary `.pptx` or `.pdf`, max 25 MB / 26,214,400 bytes, max 40 slides)
  * `title` (optional string `3..200` chars; defaults to sanitized filename stem)
* **Backend Validation & Processing Requirements:**
  * Validate extension + magic bytes (`PK\x03\x04` OOXML ZIP for `.pptx`, `%PDF-` for `.pdf`).
  * Enforce zip-bomb / XML safety checks via `defusedxml`.
  * Two-tier rendering: use headless LibreOffice (`soffice --headless --convert-to pdf`) + `pypdfium2` + `Pillow` when LibreOffice is installed (`render_mode: "rendered_images"`); degrade cleanly to `python-pptx` extracted titles, text, speaker notes, and embedded bitmap extraction (`render_mode: "structured_cards"`) if LibreOffice is absent. PDF uploads always use `pypdfium2` + `pypdf` (`render_mode: "rendered_images"`).
* **Field Requirements (`PptDeckDetailResponse`):**
  * **Required:** `id`, `user_id`, `title`, `original_filename`, `file_format` (`"pptx" | "pdf"`), `file_size_bytes`, `slide_count`, `render_mode` (`"rendered_images" | "structured_cards"`), `processing_status` (`"pending" | "processing" | "ready" | "failed"`), `error_message` (`string | null`), `created_at`, `slides`.
  * **Optional:** `updated_at` (`string`, ISO-8601), `image_width` (`number | null`), `image_height` (`number | null`).
  * **Required per `PptSlideItem`:** `slide_index`, `title`, `extracted_text`, `speaker_notes` (`string | null`), `has_rendered_image` (`boolean`), `has_thumbnail` (`boolean`).
* **Response (`201 Created`):** `PptDeckDetailResponse`
  ```json
  {
    "id": "uuid",
    "user_id": "uuid",
    "title": "Capstone Architecture Defense",
    "original_filename": "capstone_defense.pptx",
    "file_format": "pptx",
    "file_size_bytes": 1842310,
    "slide_count": 12,
    "render_mode": "rendered_images",
    "processing_status": "ready",
    "error_message": null,
    "created_at": "2026-12-20T09:00:00Z",
    "updated_at": "2026-12-20T09:00:03Z",
    "slides": [
      {
        "slide_index": 0,
        "title": "Problem Statement",
        "extracted_text": "Current interview preparation lacks...",
        "speaker_notes": "Emphasize zero-cost architecture.",
        "has_rendered_image": true,
        "has_thumbnail": true,
        "image_width": 1280,
        "image_height": 720
      }
    ]
  }
  ```

### 5.2 List User Decks `[STATUS: PROPOSED]`
* **Endpoint:** `GET /api/v1/decks`
* **Query Parameters:**
  * `skip`: integer, optional, default `0`, `>= 0`
  * `limit`: integer, optional, default `50`, `1 <= limit <= 100`
* **Response (`200 OK`):** JSON array of `PptDeckResponse` items (without nested `slides[]`):
  ```json
  [
    {
      "id": "uuid",
      "user_id": "uuid",
      "title": "Capstone Architecture Defense",
      "original_filename": "capstone_defense.pptx",
      "file_format": "pptx",
      "file_size_bytes": 1842310,
      "slide_count": 12,
      "render_mode": "rendered_images",
      "processing_status": "ready",
      "error_message": null,
      "created_at": "2026-12-20T09:00:00Z",
      "updated_at": "2026-12-20T09:00:03Z"
    }
  ]
  ```

### 5.3 Get Single Deck Detail & Slides `[STATUS: PROPOSED]`
* **Endpoint:** `GET /api/v1/decks/{deck_id}`
* **Response (`200 OK`):** `PptDeckDetailResponse` (matches schema in Section 5.1).

### 5.4 Protected Slide Image & Thumbnail Streams `[STATUS: PROPOSED]`
* **Endpoints:**
  * `GET /api/v1/decks/{deck_id}/slides/{slide_index}/image`
  * `GET /api/v1/decks/{deck_id}/slides/{slide_index}/thumbnail`
* **Auth Handling:** Protected via standard `Authorization: Bearer <access_token>` header (frontend fetches via `fetch` `Blob` -> `URL.createObjectURL`, never putting JWT tokens in URL query parameters).
* **Response (`200 OK`):** Binary image payload (`image/webp` or `image/png`) with `Cache-Control: private, max-age=300`.
* **Error Responses:** `401` (unauthenticated), `403` (not deck owner), `404` (deck missing, `slide_index` out of range, or slide has no rendered image).

### 5.5 Delete Uploaded Deck `[STATUS: PROPOSED]`
* **Endpoint:** `DELETE /api/v1/decks/{deck_id}`
* **Behavior:** Deletes `ppt_decks` and cascade `ppt_slides` rows, removes stored source/image files from `storage/decks/`, and preserves historical `presentation_sessions` cleanly with `deck_id = NULL` (`ON DELETE SET NULL`).
* **Response (`200 OK` or `204 No Content`):**
  * `200 OK`:
    ```json
    {
      "deleted": true,
      "deck_id": "uuid"
    }
    ```
  * Or `204 No Content` (empty body — handled by frontend `httpClient.delete`).

### 5.6 Additive Extension to Presentation Creation `[STATUS: PROPOSED]`
* **Endpoint:** `POST /api/v1/presentations`
* **Additive Optional Request Field:**
  * `deck_id` (`UUID | undefined`, optional) — Links an owned `ready` deck from `ppt_decks`. `slide_outline` remains required/populated (derived from deck slide titles) for backward compatibility.
* **Additive Response Fields (`PresentationResponse`):**
  * `deck_id` (`UUID | null`, optional/nullable)
  * `presentation_source` (`"manual_outline" | "uploaded_deck"`, optional)

---

## 6. Future Phases Contract Roadmap `[STATUS: PROPOSED]`

* **Phase 3 (Multimodal Presentation Coaching):** Nullable `audio_recordings.interview_id` + optional `presentation_id` on `POST /api/v1/audio/upload`, `slide_timings` in `POST /api/v1/presentations/{id}/slides/progress`, and spoken-to-slide alignment fields in `PresentationReportResponse`.
* **Phase 4 (7-Subject Technical Interview Prep):** `GET /api/v1/curriculum/subjects`, `GET /api/v1/curriculum/subjects/{subject}/topics`, `GET /api/v1/curriculum/analytics/weak-topics`, additive `subject_slug`, `topic_slug`, `practice_mode` on `POST /api/v1/interviews`, plus `ideal_answer_summary` and `detected_mistakes` on `AnswerEvaluationResponse`.
