# InterviewLens AI — Shared API Contract & Governance Specification

**Document Version:** 0.1.0-draft  
**Status:** DRAFT / INITIAL GOVERNANCE OUTLINE  
**Repository:** `InterviewLens-AI`  
**Shared Path:** `docs/api-contract.md`  

---

## 1. Project Overview & Ownership

InterviewLens AI (Adaptive AI-Based Interview and Presentation Assessment System) is collaboratively developed by two independent engineers working across dedicated Git branches:

* **Frontend Ownership:** Chandrashekhar M D (Branch: `frontend`, Workspace: `/frontend`)
* **Backend Ownership:** Lohith (Branch: `backend`, Workspace: `/backend`)

This document defines the interface boundary between the frontend presentation layer and the backend machine-learning / assessment services. It establishes protocol governance, lifecycle definitions, and schema placeholders.

> **CRITICAL CONTRACT NOTICE:**  
> This document is an initial governance and structure specification. It is **not** an active implementation contract. The backend currently implements **zero** verified endpoints. All endpoint paths, payload structures, schemas, and status codes outlined below are strictly marked `[STATUS: PROPOSED]` or `[STATUS: PLACEHOLDER]`. They are proposals for review and mutual agreement, not unilateral specifications.

---

## 2. Contract Governance & Status Definitions

To prevent divergence between independent frontend and backend development tracks, every endpoint, schema, and lifecycle state in this document must carry an explicit status tag:

* `[STATUS: PROPOSED]` — A draft specification proposed by either developer. It is non-binding and subject to review and modification based on backend architecture or frontend UI requirements.
* `[STATUS: AGREED]` — Formally reviewed, discussed, and accepted by both Chandrashekhar and Lohith. Once marked `AGREED`, mock adapters and backend service skeletons may be implemented against this shape.
* `[STATUS: VERIFIED]` — The endpoint is fully implemented on the backend, operational on `localhost`, and validated with automated integration checks matching the agreed TypeScript schemas.

### 2.1 Change Approval Process
1. **Proposal:** Either developer submits changes to this document via a pull request or patch branch with items tagged `[STATUS: PROPOSED]`.
2. **Review:** The other developer reviews the proposal for technical feasibility, resource constraints, and data structure suitability.
3. **Mutual Agreement:** Once both developers agree, the tag is updated to `[STATUS: AGREED]`.
4. **Implementation & Verification:** Backend implements the endpoint; frontend validates the mock/HTTP adapter against the live server. Upon successful end-to-end testing, the tag becomes `[STATUS: VERIFIED]`.
5. **No Breaking Changes:** Existing `[STATUS: AGREED]` schemas cannot be unilaterally altered without re-opening the review cycle.

---

## 3. Communication Standards & Common Envelope

### 3.1 Base Configuration `[STATUS: PROPOSED]`
* **Protocol:** HTTP/1.1 (Local REST API)
* **Base URL:** `http://localhost:8000/api/v1` (Configured via `VITE_API_BASE_URL` in frontend `.env`)
* **Content-Type:** `application/json; charset=utf-8`

### 3.2 Standard Response Envelope `[STATUS: PROPOSED]`
All HTTP responses should conform to a consistent envelope structure:

```json
{
  "success": true,
  "data": {},
  "error": null,
  "meta": {
    "timestamp": "2026-11-24T15:30:00Z",
    "requestId": "req_sample_id_placeholder"
  }
}
```

### 3.3 Error Representation `[STATUS: PLACEHOLDER]`
When `success` is `false`, the response will supply a structured error object:

```json
{
  "success": false,
  "data": null,
  "error": {
    "code": "ERROR_CODE_PLACEHOLDER",
    "message": "Human-readable description of error.",
    "details": {}
  },
  "meta": {
    "timestamp": "2026-11-24T15:30:00Z",
    "requestId": "req_sample_id_placeholder"
  }
}
```

---

## 4. Session Lifecycle Definitions `[STATUS: PLACEHOLDER]`

The lifecycle of an assessment session is proposed to follow this state machine:

```
  [INITIALIZED]
        │
        ▼ (User starts session)
  [IN_PROGRESS] ◄──► [PAUSED] (Optional)
        │
        ▼ (User finishes session / submits answers)
  [PROCESSING_ASSESSMENT]
        │
        ├──────────────────────┐
        ▼                      ▼
  [COMPLETED]               [FAILED / ABORTED]
```

* **`INITIALIZED`:** Session configuration created; devices tested; questions queued.
* **`IN_PROGRESS`:** Active interview or presentation timer running; answers or telemetry streaming/recording.
* **`PAUSED`:** Timer paused; stream processing suspended.
* **`PROCESSING_ASSESSMENT`:** Data submitted; backend scoring/assessment calculation underway.
* **`COMPLETED`:** Evaluation report generated and available for retrieval.
* **`FAILED / ABORTED`:** Session terminated by user or aborted due to unrecoverable hardware/network failure.

---

## 5. Draft Functional Sections & Endpoint Proposals

All endpoints below are non-binding proposals subject to joint backend review.

### 5.1 System Health & Diagnostics
* **Endpoint Proposal:** `GET /health` `[STATUS: PROPOSED]`
  * **Purpose:** Connectivity check for frontend to verify local backend availability.
  * **Response Placeholder:**
    ```json
    {
      "success": true,
      "data": {
        "status": "ok",
        "version": "0.1.0",
        "service": "interviewlens-backend"
      },
      "error": null
    }
    ```

### 5.2 Session Management `[STATUS: PROPOSED]`
* **Endpoint Proposal:** `POST /sessions` `[STATUS: PROPOSED]`
  * **Purpose:** Initialize a new interview or presentation rehearsal session.
  * **Request Payload Placeholder:**
    ```json
    {
      "mode": "technical_interview",
      "targetRole": "software_engineer",
      "difficulty": "entry",
      "questionCount": 5
    }
    ```
  * **Response Placeholder:** Returns created session ID and generated question bank.

* **Endpoint Proposal:** `GET /sessions/{sessionId}` `[STATUS: PROPOSED]`
  * **Purpose:** Retrieve current session status and question progress.

### 5.3 Interview Interaction & Answer Submission `[STATUS: PROPOSED]`
* **Endpoint Proposal:** `POST /sessions/{sessionId}/answers` `[STATUS: PROPOSED]`
  * **Purpose:** Submit user response for a specific question (supports text transcript or audio metadata).
  * **Request Payload Placeholder:**
    ```json
    {
      "questionId": "q_sample_01",
      "answerText": "Candidate response text placeholder...",
      "durationSeconds": 65,
      "inputMethod": "speech_to_text"
    }
    ```
  * **Response Placeholder:** Acknowledgment and submission receipt.

### 5.4 Presentation & Speech Delivery Telemetry `[STATUS: PROPOSED]`
* **Endpoint Proposal:** `POST /sessions/{sessionId}/telemetry` `[STATUS: PROPOSED]`
  * **Purpose:** Batch submission of observable delivery indicators (speech pacing, pause counts, observable head orientation estimates).
  * **Note:** Must strictly adhere to observable physical metrics; no psychological inference or confidence scoring.
  * **Request Payload Placeholder:**
    ```json
    {
      "elapsedSeconds": 120,
      "calculatedWpm": 142,
      "detectedPauses": 2,
      "fillerWordCount": 3,
      "headOrientationEstimate": "center_aligned"
    }
    ```

### 5.5 Assessment Evaluation & Reporting `[STATUS: PROPOSED]`
* **Endpoint Proposal:** `POST /sessions/{sessionId}/evaluate` `[STATUS: PROPOSED]`
  * **Purpose:** Finalize session and trigger comprehensive assessment computation.

* **Endpoint Proposal:** `GET /sessions/{sessionId}/report` `[STATUS: PROPOSED]`
  * **Purpose:** Retrieve the finalized performance assessment scorecard.
  * **Response Payload Placeholder:**
    ```json
    {
      "success": true,
      "data": {
        "sessionId": "sess_sample_placeholder",
        "overallScore": 82,
        "metrics": {
          "speechPacing": { "score": 85, "averageWpm": 140, "feedback": "Well-regulated speech rate." },
          "fluency": { "score": 78, "fillerWordCount": 6, "feedback": "Minor hesitation observed." },
          "contentRelevance": { "score": 84, "feedback": "Addressed key technical parameters." }
        },
        "recommendations": [
          "Maintain current pacing during complex explanations."
        ],
        "disclaimer": "Automated evaluation based on observable delivery signals. Does not measure internal psychological states or traits."
      },
      "error": null
    }
    ```

---

## 6. Integration Validation Protocol `[STATUS: PLACEHOLDER]`

Before activating live HTTP mode (`VITE_USE_MOCK=false`) in the frontend:

1. **Pre-Integration Review:** Chandrashekhar and Lohith hold a contract review checkpoint to promote relevant endpoints from `[STATUS: PROPOSED]` to `[STATUS: AGREED]`.
2. **Backend Availability Check:** The frontend sends a probe request to `GET /api/v1/health`.
3. **Schema Compliance Verification:** Responses from the local backend must validate against the TypeScript interfaces defined in `frontend/src/types/`.
4. **Error Handling Check:** The backend must return standardized error payloads for invalid requests (e.g., HTTP 400 with `error.code`), and the frontend must demonstrate non-blocking UI alert handling.
5. **Joint Verification Sign-off:** Endpoints that pass end-to-end integration testing are updated to `[STATUS: VERIFIED]`.
