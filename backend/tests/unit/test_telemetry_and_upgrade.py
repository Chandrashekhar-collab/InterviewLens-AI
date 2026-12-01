"""Unit tests for head-orientation, gesture telemetry, adaptive role/weakness ranking, and rate limiting."""

from types import SimpleNamespace
import pytest

from app.core.rate_limit import InMemoryRateLimiter, RateLimitExceededException
from app.engines.question_gen.adaptive_engine import AdaptiveQuestionEngine
from app.engines.telemetry import GestureObservationAggregator, HeadOrientationAggregator


def test_head_orientation_aggregation_valid_and_interruptions():
    """Verify objective yaw/pitch/roll, facing ratio, direction changes, and interruptions."""
    samples = [
        {"timestamp_ms": 100, "face_detected": True, "yaw_deg": 4.0, "pitch_deg": -2.0, "roll_deg": 1.0, "confidence": 0.95},
        {"timestamp_ms": 200, "face_detected": True, "yaw_deg": 6.0, "pitch_deg": 3.0, "roll_deg": 0.0, "confidence": 0.90},
        {"timestamp_ms": 300, "face_detected": True, "yaw_deg": 28.0, "pitch_deg": 5.0, "roll_deg": 2.0, "confidence": 0.85},
        {"timestamp_ms": 400, "face_detected": False, "yaw_deg": None, "pitch_deg": None, "roll_deg": None, "confidence": None},
    ]
    agg = HeadOrientationAggregator.aggregate(samples)

    assert agg["total_samples"] == 4
    assert agg["valid_samples"] == 3
    assert agg["measurement_coverage"] == 0.75
    assert agg["facing_camera_ratio"] == pytest.approx(2 / 3, abs=0.001)
    assert agg["direction_changes"] == 1
    assert agg["tracking_interruptions"] == 1
    assert agg["avg_confidence"] == 0.9
    assert "does not prove eye contact" in agg["limitation_note"]


def test_head_orientation_no_fabrication_when_no_face_detected():
    """Verify missing/undetected samples never fabricate orientation angles or facing ratios."""
    samples = [
        {"timestamp_ms": 100, "face_detected": False},
        {"timestamp_ms": 200, "face_detected": False},
    ]
    agg = HeadOrientationAggregator.aggregate(samples)

    assert agg["total_samples"] == 2
    assert agg["valid_samples"] == 0
    assert agg["measurement_coverage"] == 0.0
    assert agg["avg_yaw_deg"] is None
    assert agg["avg_pitch_deg"] is None
    assert agg["avg_roll_deg"] is None
    assert agg["facing_camera_ratio"] is None
    assert agg["avg_confidence"] is None


def test_gesture_observation_aggregation_objective_only():
    """Verify gesture aggregation computes counts/ratios without subjective personality labels."""
    samples = [
        {"timestamp_ms": 100, "visible_hands_count": 2, "recognized_gesture": "open_palm", "confidence": 0.9, "movement_detected": True},
        {"timestamp_ms": 200, "visible_hands_count": 1, "recognized_gesture": "pointing", "confidence": 0.8, "movement_detected": True},
        {"timestamp_ms": 300, "visible_hands_count": 0, "recognized_gesture": "none", "confidence": None, "movement_detected": False},
        {"timestamp_ms": 400, "visible_hands_count": 1, "recognized_gesture": None, "confidence": 0.85, "movement_detected": False},
    ]
    agg = GestureObservationAggregator.aggregate(samples)

    assert agg["total_samples"] == 4
    assert agg["valid_samples"] == 3
    assert agg["tracking_coverage"] == 0.75
    assert agg["recognized_gestures_breakdown"] == {"open_palm": 1, "pointing": 1}
    assert agg["total_gesture_events"] == 2
    assert agg["movement_observations_count"] == 2
    assert agg["tracking_interruptions"] == 1
    assert "do not classify confidence" in agg["limitation_note"]


def test_adaptive_engine_prefers_role_and_weakness_overlap():
    """Verify AdaptiveQuestionEngine ranks role-matched and weakness-relevant questions higher."""
    q_generic = SimpleNamespace(
        category="technical",
        difficulty="medium",
        target_roles=["general"],
        keywords=["B-Tree", "Hash index"],
        question_text="Describe database indexing.",
    )
    q_role_and_weakness = SimpleNamespace(
        category="technical",
        difficulty="medium",
        target_roles=["backend_developer"],
        keywords=["Redis", "TTL", "invalidation"],
        question_text="How does caching work with Redis and TTL invalidation?",
    )

    score_generic = AdaptiveQuestionEngine.score_candidate_question(
        question=q_generic,
        target_category="technical",
        target_difficulty="medium",
        target_role="backend_developer",
        weak_concepts=["TTL", "invalidation"],
    )
    score_targeted = AdaptiveQuestionEngine.score_candidate_question(
        question=q_role_and_weakness,
        target_category="technical",
        target_difficulty="medium",
        target_role="backend_developer",
        weak_concepts=["TTL", "invalidation"],
    )
    assert score_targeted > score_generic


def test_in_memory_rate_limiter_enforces_limit():
    """Verify sliding-window rate limiter blocks excess requests and resets cleanly."""
    limiter = InMemoryRateLimiter()
    limiter.check("auth:127.0.0.1:/login", max_requests=2, window_seconds=60)
    limiter.check("auth:127.0.0.1:/login", max_requests=2, window_seconds=60)

    with pytest.raises(RateLimitExceededException) as exc:
        limiter.check("auth:127.0.0.1:/login", max_requests=2, window_seconds=60)
    assert exc.value.status_code == 429

    limiter.reset()
    limiter.check("auth:127.0.0.1:/login", max_requests=2, window_seconds=60)


def test_ai_provider_availability_and_graceful_fallback(monkeypatch):
    """Verify AI provider defaults to none and falls back cleanly on missing config or HTTP failure."""
    import httpx
    from unittest.mock import patch
    from app.engines.answer_evaluation import AIProviderClient, AnswerEvaluationPipeline

    status_default = AIProviderClient.get_status()
    assert status_default["provider"] == "none"
    assert status_default["available"] is False
    assert status_default["mode"] == "deterministic-heuristic"

    monkeypatch.setattr("app.config.settings.AI_PROVIDER", "openai_compatible")
    monkeypatch.setattr("app.config.settings.AI_API_BASE_URL", "https://example.invalid/v1")
    monkeypatch.setattr("app.config.settings.AI_API_KEY", "test-key")
    monkeypatch.setattr("app.config.settings.AI_MODEL_NAME", "test-model")

    assert AIProviderClient.get_status()["available"] is True

    with patch("httpx.Client.post", side_effect=httpx.ConnectTimeout("Timed out")):
        res = AnswerEvaluationPipeline.evaluate(
            answer_text="SQL uses ACID transactions and relational schemas.",
            question_text="Explain SQL vs NoSQL.",
            category="technical",
            ideal_answer_rubric="Cover ACID and schemas.",
            keywords=["ACID", "schemas"],
        )
    assert res["feedback_source"] == "deterministic-heuristic-fallback"
    assert res["overall_score"] > 0.0


def test_data_analyst_role_filtering_excludes_unrelated_architecture_question():
    """Verify Data Analyst interviews rank role-matched analytics questions above distributed rate limiter."""
    rate_limiter_q = SimpleNamespace(
        category="technical",
        difficulty="hard",
        target_roles=["software_engineer", "backend_developer", "systems_architect"],
        keywords=["Token Bucket", "Sliding Window", "Redis"],
        question_text="How would you design a distributed rate limiter across stateless backend instances?",
    )
    analyst_q = SimpleNamespace(
        category="technical",
        difficulty="medium",
        target_roles=["data_analyst", "data_scientist", "data_engineer"],
        keywords=["window functions", "PARTITION BY", "cohort"],
        question_text="How do SQL window functions differ from GROUP BY aggregations?",
    )

    score_rate_limiter = AdaptiveQuestionEngine.score_candidate_question(
        question=rate_limiter_q,
        target_category="technical",
        target_difficulty="hard",
        target_role="Data Analyst",
    )
    score_analyst = AdaptiveQuestionEngine.score_candidate_question(
        question=analyst_q,
        target_category="technical",
        target_difficulty="hard",
        target_role="Data Analyst",
    )
    assert score_analyst > score_rate_limiter
