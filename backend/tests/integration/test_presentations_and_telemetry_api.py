"""Integration tests for presentation lifecycle, CV telemetry payloads, and upgraded reports."""

import io
from unittest.mock import patch
import pytest
from httpx import AsyncClient

from tests.unit.test_speech_engine import generate_synthetic_wav_bytes


async def get_auth_headers(client: AsyncClient, email: str, name: str) -> dict:
    await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password12345!", "full_name": name},
    )
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Password12345!"},
    )
    return {"Authorization": f"Bearer {login_res.json()['access_token']}"}


@pytest.mark.asyncio
async def test_presentation_lifecycle_telemetry_and_report(client: AsyncClient, tmp_path):
    """Verify full presentation flow: create -> start -> slide progress -> telemetry -> complete -> report."""
    headers_a = await get_auth_headers(client, "pres_owner@example.com", "Presenter A")
    headers_b = await get_auth_headers(client, "pres_other@example.com", "Other B")

    create_res = await client.post(
        "/api/v1/presentations",
        json={
            "title": "System Architecture Capstone",
            "topic": "Distributed Caching & Observability",
            "target_audience": "college_panel",
            "target_duration_seconds": 300,
            "slide_outline": ["Problem Statement", "Architecture", "Benchmarks", "Conclusion"],
        },
        headers=headers_a,
    )
    assert create_res.status_code == 201
    pres_id = create_res.json()["id"]
    assert create_res.json()["status"] == "draft"

    # Start presentation
    start_res = await client.post(f"/api/v1/presentations/{pres_id}/start", headers=headers_a)
    assert start_res.status_code == 200
    assert start_res.json()["status"] == "in_progress"
    assert start_res.json()["covered_slides"] == [0]

    # Retrieve slides
    slides_res = await client.get(f"/api/v1/presentations/{pres_id}/slides", headers=headers_a)
    assert slides_res.status_code == 200
    assert slides_res.json()["total_slides"] == 4
    assert slides_res.json()["slides"][0]["is_current"] is True

    # Advance through slides 1, 2, 3
    for idx in (1, 2, 3):
        slide_res = await client.post(
            f"/api/v1/presentations/{pres_id}/slides/progress",
            json={"slide_index": idx},
            headers=headers_a,
        )
        assert slide_res.status_code == 200
        assert idx in slide_res.json()["covered_slides"]

    # Out-of-range slide index -> 400
    bad_slide = await client.post(
        f"/api/v1/presentations/{pres_id}/slides/progress",
        json={"slide_index": 99},
        headers=headers_a,
    )
    assert bad_slide.status_code == 400

    # Submit head-orientation & gesture telemetry
    head_res = await client.post(
        f"/api/v1/presentations/{pres_id}/telemetry/head-orientation",
        json={
            "source": "mediapipe_face_landmarker",
            "samples": [
                {"timestamp_ms": 0, "face_detected": True, "yaw_deg": 2.0, "pitch_deg": 1.0, "roll_deg": 0.0, "confidence": 0.92},
                {"timestamp_ms": 500, "face_detected": True, "yaw_deg": 5.0, "pitch_deg": -3.0, "roll_deg": 1.0, "confidence": 0.90},
            ],
        },
        headers=headers_a,
    )
    assert head_res.status_code == 201
    assert head_res.json()["facing_camera_ratio"] == 1.0

    gest_res = await client.post(
        f"/api/v1/presentations/{pres_id}/telemetry/gestures",
        json={
            "source": "mediapipe_hands",
            "samples": [
                {"timestamp_ms": 0, "visible_hands_count": 2, "recognized_gesture": "open_palm", "confidence": 0.88, "movement_detected": True},
            ],
        },
        headers=headers_a,
    )
    assert gest_res.status_code == 201
    assert gest_res.json()["total_gesture_events"] == 1

    # Complete presentation (without audio -> missing_metrics must transparently list 'speech_analysis')
    comp_res = await client.post(f"/api/v1/presentations/{pres_id}/complete", headers=headers_a)
    assert comp_res.status_code == 200
    rep = comp_res.json()
    assert rep["presentation"]["status"] == "completed"
    assert rep["slide_coverage_ratio"] == 1.0
    assert rep["head_orientation"] is not None
    assert rep["gesture_observations"] is not None
    assert "speech_analysis" in rep["missing_metrics"]

    # List presentation history & retrieve persisted report
    list_res = await client.get("/api/v1/presentations", headers=headers_a)
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    get_rep = await client.get(f"/api/v1/presentations/{pres_id}/report", headers=headers_a)
    assert get_rep.status_code == 200

    # Cross-user ownership guard -> 403
    assert (await client.get(f"/api/v1/presentations/{pres_id}/report", headers=headers_b)).status_code == 403
    assert (
        await client.post(
            f"/api/v1/presentations/{pres_id}/telemetry/head-orientation",
            json={"samples": [{"timestamp_ms": 0, "face_detected": False}]},
            headers=headers_b,
        )
    ).status_code == 403


@pytest.mark.asyncio
async def test_interview_telemetry_and_historical_comparison_in_report(client: AsyncClient):
    """Verify interview telemetry endpoints and historical_comparison across completed interviews."""
    headers = await get_auth_headers(client, "hist_comp@example.com", "Hist User")

    # 1. Complete first interview
    i1 = (
        await client.post(
            "/api/v1/interviews",
            json={"title": "Mock 1", "interview_type": "technical", "difficulty_level": "easy", "total_questions": 1},
            headers=headers,
        )
    ).json()["id"]
    q1 = (await client.post(f"/api/v1/interviews/{i1}/start", headers=headers)).json()
    await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": i1,
            "interview_question_id": q1["interview_question_id"],
            "answer_text": "SQL uses ACID transactions.",
        },
        headers=headers,
    )
    await client.post(f"/api/v1/interviews/{i1}/complete", headers=headers)

    # 2. Run second interview with head-orientation telemetry
    i2 = (
        await client.post(
            "/api/v1/interviews",
            json={"title": "Mock 2", "interview_type": "technical", "difficulty_level": "easy", "total_questions": 1},
            headers=headers,
        )
    ).json()["id"]
    q2 = (await client.post(f"/api/v1/interviews/{i2}/start", headers=headers)).json()
    await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": i2,
            "interview_question_id": q2["interview_question_id"],
            "answer_text": (
                "SQL relational databases enforce ACID transactions and rigid schemas, whereas NoSQL "
                "databases offer flexible schemas and horizontal scaling for unstructured data."
            ),
        },
        headers=headers,
    )
    head_res = await client.post(
        f"/api/v1/interviews/{i2}/telemetry/head-orientation",
        json={
            "samples": [
                {"timestamp_ms": 0, "face_detected": True, "yaw_deg": 3.0, "pitch_deg": 2.0, "roll_deg": 0.0, "confidence": 0.95}
            ]
        },
        headers=headers,
    )
    assert head_res.status_code == 201
    await client.post(f"/api/v1/interviews/{i2}/complete", headers=headers)

    rep2 = (await client.get(f"/api/v1/interviews/{i2}/report", headers=headers)).json()
    assert rep2["head_orientation"] is not None
    assert "gesture_observations" in rep2["missing_metrics"]
    assert rep2["historical_comparison"] is not None
    assert rep2["historical_comparison"]["prior_completed_interviews"] == 1
    assert rep2["historical_comparison"]["score_delta"] is not None
    assert len(rep2["adaptive_question_history"]) == 1

    # 3. Incomplete (draft) interview report returns cleanly without fabricating scores
    i3 = (
        await client.post(
            "/api/v1/interviews",
            json={"title": "Incomplete Draft", "interview_type": "technical", "total_questions": 2},
            headers=headers,
        )
    ).json()["id"]
    rep3_res = await client.get(f"/api/v1/interviews/{i3}/report", headers=headers)
    assert rep3_res.status_code == 200
    rep3 = rep3_res.json()
    assert rep3["interview"]["status"] == "draft"
    assert rep3["overall_interview_score"] is None
    assert rep3["session_duration_seconds"] is None
