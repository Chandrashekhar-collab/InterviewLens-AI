"""Integration tests for Personalized Candidate Feedback endpoints and persistence."""

import uuid
import pytest
from httpx import AsyncClient


async def _register_and_login(client: AsyncClient, email: str, full_name: str) -> str:
    reg_res = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": full_name,
        },
    )
    assert reg_res.status_code == 201
    login_res = await client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Password123!"},
    )
    assert login_res.status_code == 200
    return login_res.json()["access_token"]


@pytest.mark.asyncio
async def test_personalized_feedback_lifecycle_progress_and_ownership(client: AsyncClient) -> None:
    token = await _register_and_login(
        client, f"fb_cand_{uuid.uuid4().hex[:8]}@example.com", "Feedback Candidate"
    )
    headers = {"Authorization": f"Bearer {token}"}

    # Unauthenticated request must fail
    unauth = await client.get(f"/api/v1/interviews/{uuid.uuid4()}/feedback")
    assert unauth.status_code in (401, 403)

    # Session 1: low-effort short answer
    int1 = await client.post(
        "/api/v1/interviews",
        json={
            "title": "Python Baseline",
            "target_role": "software_engineer",
            "subject": "python",
            "interview_type": "technical",
            "difficulty_level": "beginner",
            "total_questions": 1,
        },
        headers=headers,
    )
    assert int1.status_code == 201
    id1 = int1.json()["id"]

    start1 = await client.post(f"/api/v1/interviews/{id1}/start", headers=headers)
    assert start1.status_code == 200
    iq1 = start1.json()["interview_question_id"]

    ev1 = await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": id1,
            "interview_question_id": iq1,
            "answer_text": "Python uses variables and functions.",
        },
        headers=headers,
    )
    assert ev1.status_code == 201
    comp1 = await client.post(f"/api/v1/interviews/{id1}/complete", headers=headers)
    assert comp1.status_code == 200

    # Session 2: detailed answer on same subject
    int2 = await client.post(
        "/api/v1/interviews",
        json={
            "title": "Python Followup",
            "target_role": "software_engineer",
            "subject": "python",
            "interview_type": "technical",
            "difficulty_level": "intermediate",
            "total_questions": 1,
        },
        headers=headers,
    )
    assert int2.status_code == 201
    id2 = int2.json()["id"]

    start2 = await client.post(f"/api/v1/interviews/{id2}/start", headers=headers)
    assert start2.status_code == 200
    iq2 = start2.json()["interview_question_id"]

    ev2 = await client.post(
        "/api/v1/evaluations/text",
        json={
            "interview_id": id2,
            "interview_question_id": iq2,
            "answer_text": (
                "In Python, memory management uses reference counting combined with cyclic garbage collection. "
                "Decorators wrap functions via closures and functools.wraps, while generators yield items lazily "
                "to minimize memory footprint across large data streams and iterators."
            ),
        },
        headers=headers,
    )
    assert ev2.status_code == 201
    comp2 = await client.post(f"/api/v1/interviews/{id2}/complete", headers=headers)
    assert comp2.status_code == 200

    # Fetch personalized feedback for Session 2
    fb_res = await client.get(f"/api/v1/interviews/{id2}/feedback", headers=headers)
    assert fb_res.status_code == 200
    fb = fb_res.json()
    assert fb["interview_id"] == id2
    assert fb["overall_score"] is not None
    assert len(fb["learning_roadmap"]) == 7
    assert fb["interview_readiness"]["level"] in {"Beginner", "Developing", "Intermediate", "Advanced"}
    assert "not a guaranteed hiring prediction" in fb["interview_readiness"]["disclaimer"]
    assert fb["progress_tracking"]["prior_completed_interviews"] == 1
    assert fb["progress_tracking"]["previous_average_score"] is not None
    assert len(fb["practice_questions"]) >= 1

    # Also embedded in /report
    rep_res = await client.get(f"/api/v1/interviews/{id2}/report", headers=headers)
    assert rep_res.status_code == 200
    assert rep_res.json()["personalized_feedback"]["interview_id"] == id2

    # Feedback history endpoint lists both completed sessions
    hist_res = await client.get("/api/v1/reports/feedback-history", headers=headers)
    assert hist_res.status_code == 200
    hist = hist_res.json()
    assert len(hist) == 2

    # Draft/incomplete interview without evaluations returns graceful feedback
    draft_res = await client.post(
        "/api/v1/interviews",
        json={
            "title": "Draft Empty Session",
            "target_role": "software_engineer",
            "subject": "dbms",
            "interview_type": "technical",
            "difficulty_level": "beginner",
            "total_questions": 2,
        },
        headers=headers,
    )
    assert draft_res.status_code == 201
    draft_id = draft_res.json()["id"]
    draft_fb = await client.get(f"/api/v1/interviews/{draft_id}/feedback", headers=headers)
    assert draft_fb.status_code == 200
    assert draft_fb.json()["overall_score"] is None
    assert draft_fb.json()["score_trend"] == "insufficient_data"

    # Cross-user ownership check returns 403
    other_token = await _register_and_login(
        client, f"fb_other_{uuid.uuid4().hex[:8]}@example.com", "Other User"
    )
    other_headers = {"Authorization": f"Bearer {other_token}"}
    forbidden_res = await client.get(f"/api/v1/interviews/{id2}/feedback", headers=other_headers)
    assert forbidden_res.status_code == 403
