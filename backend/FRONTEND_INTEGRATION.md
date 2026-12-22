# InterviewLens AI - Frontend Integration Guide

**Prepared for:** Frontend Developer (Chandrashekhar MD)
**Backend:** InterviewLens AI
**Backend Base URL:** `http://127.0.0.1:8000/api/v1`
**Swagger UI:** `http://127.0.0.1:8000/api/v1/docs`

---

## 1. CORS and Environment Configuration

Default allowed frontend origins:

- `http://localhost:3000`
- `http://localhost:5173`
- `http://127.0.0.1:3000`
- `http://127.0.0.1:5173`

All protected endpoints require:

```http
Authorization: Bearer <ACCESS_TOKEN>
```

Centralize the API URL in the frontend configuration:

```javascript
const API_BASE_URL = "http://127.0.0.1:8000/api/v1";
```

Configure CORS origins in the backend environment according to the actual frontend development environment.

---

## 2. Standard Error Response

Domain errors use the following JSON structure:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Human-readable error message",
    "details": null
  }
}
```

Common HTTP status codes:

| Status | Description |
|---|---|
| 200 | Request successful |
| 201 | Resource created |
| 400 | Invalid request or application state |
| 401 | Missing or expired authentication |
| 403 | Access denied |
| 404 | Resource not found |
| 422 | Validation error |
| 429 | Rate limit exceeded |
| 500 | Internal server error |

---

## 3. Authentication Module

### 3.1 Register

**Endpoint:** `POST /auth/register`

Request:

```json
{
  "email": "candidate@example.com",
  "password": "StrongPassword@123",
  "full_name": "Candidate Name"
}
```

Expected status: `201 Created`.

### 3.2 Login

**Endpoint:** `POST /auth/login`

Request:

```json
{
  "email": "candidate@example.com",
  "password": "StrongPassword@123"
}
```

Response example:

```json
{
  "access_token": "<ACCESS_TOKEN>",
  "refresh_token": "<REFRESH_TOKEN>",
  "token_type": "bearer",
  "expires_in": 900
}
```

Expected status: `200 OK`.

### 3.3 Refresh Token

**Endpoint:** `POST /auth/refresh`

Request:

```json
{
  "refresh_token": "<REFRESH_TOKEN>"
}
```

Refresh tokens use single-use rotation. Replace the old refresh token with the newly returned token after a successful refresh.

### 3.4 Current User

**Endpoint:** `GET /auth/me`

Requires Bearer authentication.

### 3.5 Logout

**Endpoint:** `POST /auth/logout`

Request:

```json
{
  "refresh_token": "<REFRESH_TOKEN>"
}
```

Requires Bearer authentication.

### Authentication Workflow

1. Register the candidate.
2. Log in using the registered credentials.
3. Store the returned access and refresh tokens securely.
4. Attach the access token to protected API requests.
5. Refresh the access token when required.
6. Replace the old refresh token after rotation.
7. Log out when the user ends the session.

---

## 4. Interview Management and Adaptive Questions

### 4.1 Create Interview

**Endpoint:** `POST /interviews`

Request:

```json
{
  "title": "Python Backend Mock Interview",
  "target_role": "software_engineer",
  "subject": "python",
  "interview_type": "technical",
  "difficulty_level": "beginner",
  "experience_level": "mid",
  "total_questions": 5
}
```

Supported optional `subject` values: `"python"`, `"dsa"`, `"dbms"`.
Supported `difficulty_level` values: `"easy"`, `"medium"`, `"hard"`, `"beginner"`, `"intermediate"`, `"advanced"`.

Expected status: `201 Created`.

Use values accepted by the backend request schema.

### 4.2 List Interviews

**Endpoint:** `GET /interviews`

Returns the authenticated user's interview history.

### 4.3 Get Interview Details

**Endpoint:** `GET /interviews/{interview_id}`

Returns details of a specific interview.

### 4.4 Start Interview

**Endpoint:** `POST /interviews/{interview_id}/start`

Starts the interview session.

The response includes:

- `interview_question_id`
- `order_index`
- `total_questions`
- `is_last_question`
- `question`

**Important:** Save the returned `interview_question_id`. It is required when submitting answers for evaluation and associating audio recordings with interview questions.

### 4.5 Get Current Question

**Endpoint:** `GET /interviews/{interview_id}/questions/current`

Retrieves the current question and supports interview resumption.

### 4.6 Get Next Adaptive Question

**Endpoint:** `POST /interviews/{interview_id}/questions/next`

Request example:

```json
{
  "previous_answer_score": 82.5
}
```

The adaptive engine uses the previous answer score to determine the next question's difficulty.

Configured difficulty thresholds:

| Previous Score | Adaptive Action |
|---|---|
| 75 and above | Increase difficulty |
| 50-74.9 | Maintain difficulty |
| Below 50 | Decrease difficulty |

The backend can also use persisted evaluation scores when the previous score is not supplied.

### 4.7 Complete Interview

**Endpoint:** `POST /interviews/{interview_id}/complete`

Marks the interview as completed.

### 4.8 Abandon Interview

**Endpoint:** `POST /interviews/{interview_id}/abandon`

Marks the interview as abandoned.

### 4.9 Interview Report

**Endpoint:** `GET /interviews/{interview_id}/report`

Returns the consolidated interview report.

Incomplete interviews may return draft or incomplete report information.

---

## 5. Audio Upload and Speech Analysis

### 5.1 Upload Audio

**Endpoint:** `POST /audio/upload`

Content type: `multipart/form-data`.

Form fields:

| Field | Type | Description |
|---|---|---|
| `interview_id` | UUID | Interview session ID |
| `interview_question_id` | UUID | Associated question ID; optional |
| `file` | File | Audio recording |

Supported formats:

- WAV
- MP3
- M4A
- WEBM

Maximum upload size: 25 MB.

JavaScript example:

```javascript
const formData = new FormData();

formData.append("interview_id", interviewId);
formData.append("interview_question_id", questionId);
formData.append("file", audioFile);

const response = await fetch(
  `${API_BASE_URL}/audio/upload`,
  {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`
    },
    body: formData
  }
);

const result = await response.json();
```

Do not manually set the multipart Content-Type header when using browser FormData. The browser sets the required boundary.

### 5.2 Analyze Audio

**Endpoint:** `POST /audio/{recording_id}/analyze`

Expected analysis fields include:

- `transcription`
- `words_per_minute`
- `total_filler_words`
- `filler_words_breakdown`
- `pause_count`
- `long_pause_count`
- `average_pitch_hz`
- `fluency_score`
- `processing_status`

### 5.3 Retrieve Transcript

**Endpoint:** `GET /audio/{recording_id}/transcript`

### 5.4 Retrieve Audio Report

**Endpoint:** `GET /audio/{recording_id}/report`

All endpoints require authentication.

---

## 6. Answer Evaluation and Personalized Feedback

### 6.1 Evaluate Text Answer

**Endpoint:** `POST /evaluations/text`

Request:

```json
{
  "interview_id": "INTERVIEW_UUID",
  "interview_question_id": "INTERVIEW_QUESTION_UUID",
  "answer_text": "Your complete interview answer goes here.",
  "re_evaluate": false
}
```

Expected status: `201 Created`.

### 6.2 Evaluate Audio Answer

**Endpoint:** `POST /evaluations/audio/{recording_id}`

Optional request body:

```json
{
  "interview_question_id": "INTERVIEW_QUESTION_UUID",
  "re_evaluate": false
}
```

### 6.3 Retrieve Individual Evaluation

**Endpoint:** `GET /evaluations/{evaluation_id}`

Retrieves a previously saved answer evaluation.

### 6.4 Retrieve Interview Evaluation History

**Endpoint:** `GET /evaluations/interview/{interview_id}`

Returns evaluation records associated with an interview.

### 6.5 Evaluation Scores

| Field | Description |
|---|---|
| `relevance_score` | Relevance to the question |
| `keyword_coverage_score` | Expected keyword coverage |
| `rubric_coverage_score` | Evaluation criteria coverage |
| `completeness_score` | Completeness of the answer |
| `structure_score` | Answer organization |
| `overall_score` | Combined evaluation score |

### 6.6 Personalized Feedback

The response can include:

- `strengths`
- `weaknesses`
- `missing_concepts`
- `improvement_suggestions`
- `better_answer_structure`
- `practical_examples`
- `practice_recommendations`
- `improved_answer_outline`
- `follow_up_question`
- `feedback_source`
- `correctness_limitation_note`
- `star_evaluation`

The `star_evaluation` field is relevant to behavioral questions and may be null for other question categories.

### Evaluation Limitation

The current evaluator uses deterministic heuristic scoring based on keyword coverage, rubric matching, completeness and structural cues.

It does not independently guarantee factual correctness or deep code-level correctness.

The frontend should present scores as evaluation feedback rather than definitive proof of technical correctness.

---

## 7. Head Orientation and Hand Gesture Telemetry

**Important:** Do not upload raw webcam video to the backend.

The frontend should extract landmarks locally using tools such as:

- MediaPipe Face Landmarker
- MediaPipe Hands

Submit extracted measurements as JSON batches.

### 7.1 Head Orientation

Interview endpoint:

`POST /interviews/{interview_id}/telemetry/head-orientation`

Presentation endpoint:

`POST /presentations/{presentation_id}/telemetry/head-orientation`

Request example:

```json
{
  "source": "mediapipe_face_landmarker",
  "samples": [
    {
      "timestamp_ms": 1000,
      "face_detected": true,
      "yaw_deg": 4.2,
      "pitch_deg": -1.5,
      "roll_deg": 0.8,
      "confidence": 0.94
    }
  ]
}
```

### 7.2 Hand Gesture Telemetry

Interview endpoint:

`POST /interviews/{interview_id}/telemetry/gestures`

Presentation endpoint:

`POST /presentations/{presentation_id}/telemetry/gestures`

Request example:

```json
{
  "source": "mediapipe_hands",
  "samples": [
    {
      "timestamp_ms": 1000,
      "visible_hands_count": 2,
      "recognized_gesture": "open_palm",
      "confidence": 0.89,
      "movement_detected": true
    }
  ]
}
```

### Frontend Responsibilities

1. Request webcam permission from the user.
2. Process video frames locally.
3. Extract face and hand landmarks.
4. Calculate orientation and gesture measurements.
5. Batch the measurements.
6. Submit telemetry to the appropriate backend endpoint.
7. Display collected metrics in the assessment interface.

Do not submit fabricated measurements as real user telemetry.

---

## 8. Presentation Assessment Module

### 8.1 Create Presentation

**Endpoint:** `POST /presentations`

Request example:

```json
{
  "title": "AI Project Presentation",
  "topic": "Artificial Intelligence",
  "target_audience": "Technical Interview Panel",
  "target_duration_seconds": 300,
  "slide_outline": [
    "Introduction",
    "Problem Statement",
    "System Architecture",
    "Implementation",
    "Conclusion"
  ]
}
```

Expected status: `201 Created`.

### 8.2 List Presentations

**Endpoint:** `GET /presentations`

Returns the authenticated user's presentation history.

### 8.3 Get Presentation Details

**Endpoint:** `GET /presentations/{presentation_id}`

Retrieves a specific presentation session.

### 8.4 Start Presentation

**Endpoint:** `POST /presentations/{presentation_id}/start`

Expected lifecycle:

```text
draft -> in_progress -> completed
```

### 8.5 Retrieve Presentation Slides

**Endpoint:** `GET /presentations/{presentation_id}/slides`

Returns slide information, including:

- Slide details
- `covered_slides`
- `current_slide_index`
- Slide coverage status

### 8.6 Update Slide Progress

**Endpoint:** `POST /presentations/{presentation_id}/slides/progress`

Request:

```json
{
  "slide_index": 1
}
```

### 8.7 Complete Presentation

**Endpoint:** `POST /presentations/{presentation_id}/complete`

Optional request body:

```json
{
  "audio_recording_id": "AUDIO_RECORDING_UUID"
}
```

Completes the presentation and calculates and persists the report.

### 8.8 Retrieve Presentation Report

**Endpoint:** `GET /presentations/{presentation_id}/report`

Returns the consolidated presentation assessment report (`PresentationReportResponse`), including:

- **Scores (`0–100` or `null` when unmeasured):** `overall_presentation_score`, `communication_score`, `speech_fluency_score`, `body_language_score`, `presentation_delivery_score`
- **Slide Coverage:** `slide_coverage_ratio`, `slides_covered_count`, `total_slides_count`, `pacing_status`
- **Speech Metrics (`speech_metrics`):** `total_speaking_duration_seconds`, `total_words_spoken`, `speaking_speed_wpm`, `filler_word_count`, `filler_words_breakdown` (`um`, `uh`, `like`, `you know`, `actually`, `basically`), `filler_words_per_minute`, `long_pauses_count`, `fluency_score`, `fluency_indicators`
- **Behavioral Metrics (`behavioral_metrics`):** `head_movement_count`, `camera_facing_frequency`, `hand_gesture_count`, `hand_activity_count`, `hand_visibility_ratio`, `body_movement_score` / `body_movement_status` (`"unavailable"`), `posture_consistency` / `posture_status` (`"unavailable"`)
- **Feedback:** `strengths`, `weaknesses`, `recommendations` (`improvement_suggestions`), and `missing_metrics`

The report lists uncollected or unsupported modalities in `missing_metrics` instead of fabricating values.

---

## 9. Recommended Frontend Integration Workflow

### A. Authentication

1. Register the candidate.
2. Log in.
3. Store authentication tokens securely.
4. Attach the access token to protected requests.

### B. Interview

1. Create an interview.
2. Start the interview.
3. Display the first question.
4. Allow the candidate to submit a text answer or audio recording.
5. Submit the answer for evaluation.
6. Display evaluation scores and feedback.
7. Request the next adaptive question.
8. Continue until all questions are answered.
9. Complete the interview.
10. Display the consolidated interview report.

### C. Presentation

1. Create a presentation session.
2. Start the presentation.
3. Display the slide outline.
4. Track slide progression.
5. Capture audio if required.
6. Collect webcam telemetry if permission is granted.
7. Submit collected data.
8. Complete the presentation.
9. Display the presentation assessment report.

---

## 10. Frontend Development Notes

### Authentication

- Use a centralized API service.
- Attach Bearer tokens to protected requests.
- Handle 401 responses and token refresh.
- Do not expose tokens in console logs.

### API Integration

- Use Swagger as the source of truth.
- Match request fields and response schemas.
- Handle loading, success and error states.
- Validate user input before submitting requests.

### Audio

- Request microphone permission before recording.
- Display recording status.
- Validate supported file formats and file size.
- Show transcription and speech analysis results.

### Webcam and Telemetry

- Request webcam permission only when required.
- Process landmarks client-side.
- Do not upload raw webcam footage.
- Clearly communicate when webcam analysis is active.

### Reports and Dashboards

Suggested dashboard sections:

- Overall performance
- Relevance and completeness
- Keyword and rubric coverage
- Speaking fluency
- Filler words and pauses
- Strengths
- Weaknesses
- Improvement suggestions
- Interview report
- Presentation report

Only display metrics actually collected by the backend.

---

## 11. Backend Startup Instructions

Navigate to the backend directory and activate the virtual environment:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
pip install -r requirements-dev.txt
```

Apply database migrations:

```powershell
python -m alembic upgrade head
```

Start the FastAPI server:

```powershell
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Swagger documentation:

`http://127.0.0.1:8000/api/v1/docs`

Health check:

`http://127.0.0.1:8000/api/v1/health`

---

## 12. PPTX / PDF Presentation Deck APIs (`/api/v1/decks`)

1. `POST /decks/upload` (`201 Created`, `multipart/form-data`, Bearer required):
   - Form fields: `file` (`.pptx` or `.pdf`, max 25 MB, max 40 slides), optional `title`
   - Response (`DeckResponse`): `id`, `user_id`, `title`, `original_filename`, `file_format`, `file_size_bytes`, `processing_status` (`pending | processing | ready | failed`), `rendering_mode` (`rendered_images | structured_cards`), `slide_count`, `error_message`, `created_at`, `updated_at`
2. `GET /decks` (`200 OK`): Paginated (`skip`, `limit`) list of owned `DeckResponse`.
3. `GET /decks/{deck_id}` (`200 OK`): `DeckDetailResponse` including 0-based ordered `slides` (`slide_index`, `title`, `extracted_text`, `speaker_notes`, `width`, `height`, `has_image`, `has_thumbnail`, `image_url`, `thumbnail_url`, `structured_content`, `processing_status`).
4. `GET /decks/{deck_id}/slides/{slide_index}/image` (`200 OK`, `image/png` or `404` when `rendering_mode == "structured_cards"`).
5. `GET /decks/{deck_id}/slides/{slide_index}/thumbnail` (`200 OK`, `image/png` or `404` when `rendering_mode == "structured_cards"`).
6. `DELETE /decks/{deck_id}` (`200 OK`): Deletes owned deck and stored assets (`404` if missing or non-owned).
7. **Linking to Presentation Sessions**: Pass optional `"deck_id": "<deck_uuid>"` in `POST /presentations` (when provided, `slide_outline` can be omitted and is populated from the ready deck).

---

## 13. Candidate Progress Card & Report Charts (`/api/v1/reports`)

1. **Candidate Progress Card**: `GET /reports/progress-card` (`200 OK`, Bearer required)
   - Returns `CandidateProgressCardResponse`:
     - KPIs: `total_interviews`, `completed_interviews`, `total_presentations`, `completed_presentations`, `overall_average_score`, `latest_interview_score`, `best_interview_score`, `average_fluency_score`, `subject_averages`
     - **Bar Charts**: `interview_score_trend_bar`, `subject_performance_bar` (`[{label, value, category, difficulty}]`)
     - **Pie Charts**: `subject_distribution_pie`, `performance_tier_pie` (`[{label, value, percentage}]`)
     - `recent_sessions`: latest 5 completed interviews
2. **Per-Interview Chart Data**: `GET /interviews/{interview_id}/report` includes `chart_data` (`ReportChartData`) with:
   - **Bar Charts**: `question_scores_bar`, `evaluation_dimensions_bar`
   - **Pie Charts**: `category_distribution_pie`, `score_band_pie`, `speech_filler_pie`

---

## 14. Personalized Candidate Feedback System

1. **Per-Interview Feedback**: `GET /interviews/{interview_id}/feedback` (`200 OK`, Bearer required)
   - Also embedded as `personalized_feedback` inside `GET /interviews/{interview_id}/report`.
   - Stored inside `Interview.persisted_report` upon interview completion so historical reports remain fast and consistent.
   - Response (`PersonalizedFeedbackReport`):
     - `overall_score`, `score_trend` (`improving` | `declining` | `stable` | `insufficient_data`), `performance_summary`
     - `subject_performance` (map of subject/category to average score)
     - `strengths` (`[{area, order_index, score, matched_keywords, evidence_excerpt, summary}]`)
     - `weaknesses` (`[{area, order_index, score, missing_concepts, reason}]`) and `recurring_mistakes`
     - `study_topics`, `practice_questions` (`[{question_id, subject, category, difficulty, question_text}]`), and `learning_roadmap` (`Day 1` to `Day 7`)
     - `communication_feedback` (`average_relevance_score`, `average_structure_score`, `average_clarity_completeness_score`, `suggestions`, `telemetry_observations`)
     - `interview_readiness` (`level`: `Beginner` | `Developing` | `Intermediate` | `Advanced`, `reasoning`, `disclaimer`)
     - `progress_tracking` (`prior_completed_interviews`, `previous_average_score`, `current_score`, `score_delta`, `trend`, `improving_areas`, `declining_areas`, `subject_progress`)
     - `feedback_source`: `"deterministic-heuristic"`
2. **Feedback History**: `GET /reports/feedback-history` (`200 OK`, Bearer required)
   - Returns `List[PersonalizedFeedbackReport]` for the authenticated user's completed interviews.
3. **Report Download (PDF / DOCX)**: `GET /reports/{report_id}/download?format=pdf|docx` (`200 OK`, Bearer required)
   - `report_id` accepts either a completed `interview_id` or a completed `presentation_id`.
   - Returns binary `application/pdf` (`.pdf`) or `application/vnd.openxmlformats-officedocument.wordprocessingml.document` (`.docx`) with `Content-Disposition: attachment; filename="..."`.
   - Returns `400` for unsupported formats or incomplete sessions, `403` for non-owned sessions, and `404` when not found.

---

## 15. Important Integration Rules

1. Every protected endpoint requires a valid access token.
2. Use actual UUIDs returned by the backend.
3. Save `interview_question_id` when retrieving each question.
4. Use the correct interview and presentation IDs.
5. Replace refresh tokens after successful rotation.
6. Do not upload raw webcam footage.
7. Do not fabricate telemetry measurements.
8. Follow actual backend request and response schemas.
9. Handle validation and ownership errors.
10. Display only available report metrics.
11. Verify endpoint details using Swagger.
12. Do not assume an endpoint accepts fields absent from its schema.

---

**Project:** InterviewLens AI
**Backend Framework:** FastAPI
**API Documentation:** `/api/v1/docs`
**Integration Guide:** `FRONTEND_INTEGRATION.md`

**Purpose:** Provide a consistent integration reference for connecting the InterviewLens AI frontend with its backend services.
