"""Unit tests for the deterministic PersonalizedFeedbackEngine."""

import uuid

from app.engines.feedback import PersonalizedFeedbackEngine


def test_personalized_feedback_high_performer_advanced_readiness() -> None:
    interview_summary = {
        "id": str(uuid.uuid4()),
        "subject": "python",
        "difficulty_level": "intermediate",
    }
    question_items = [
        {
            "order_index": 1,
            "category": "technical",
            "subject": "python",
            "difficulty": "intermediate",
            "score": 84.0,
            "submitted_answer": "Python decorators wrap functions using closures and functools.wraps to preserve metadata.",
            "answer_evaluation": {
                "relevance_score": 88.0,
                "keyword_coverage_score": 85.0,
                "rubric_coverage_score": 82.0,
                "completeness_score": 80.0,
                "structure_score": 84.0,
                "matched_keywords": ["decorator", "closure", "functools.wraps"],
                "missing_concepts": [],
                "practice_recommendations": [],
            },
            "speech_analysis": None,
        },
        {
            "order_index": 2,
            "category": "technical",
            "subject": "python",
            "difficulty": "advanced",
            "score": 90.0,
            "submitted_answer": "Generators yield values lazily using __iter__ and __next__, saving memory on large streams.",
            "answer_evaluation": {
                "relevance_score": 92.0,
                "keyword_coverage_score": 90.0,
                "rubric_coverage_score": 88.0,
                "completeness_score": 89.0,
                "structure_score": 90.0,
                "matched_keywords": ["generator", "yield", "lazy evaluation"],
                "missing_concepts": [],
                "practice_recommendations": [],
            },
            "speech_analysis": None,
        },
    ]

    result = PersonalizedFeedbackEngine.generate(
        interview_summary=interview_summary,
        question_items=question_items,
        overall_score=87.0,
        head_orientation=None,
        gesture_observations=None,
        practice_questions=[],
        progress_comparison={
            "prior_completed_interviews": 0,
            "previous_average_score": None,
            "current_score": 87.0,
            "score_delta": None,
            "trend": "insufficient_data",
            "improving_areas": [],
            "declining_areas": [],
            "subject_progress": [],
        },
    )

    assert result["interview_readiness"]["level"] == "Advanced"
    assert "not a guaranteed hiring prediction" in result["interview_readiness"]["disclaimer"]
    assert result["score_trend"] == "improving"
    assert len(result["strengths"]) == 2
    assert "decorators" in result["strengths"][0]["evidence_excerpt"].lower()
    assert len(result["learning_roadmap"]) == 7
    assert any(
        "not assessed" in note.lower()
        for note in result["communication_feedback"]["telemetry_observations"]
    )


def test_personalized_feedback_low_performer_and_recurring_mistakes() -> None:
    interview_summary = {
        "id": str(uuid.uuid4()),
        "subject": "dbms",
        "difficulty_level": "beginner",
    }
    question_items = [
        {
            "order_index": 1,
            "category": "technical",
            "subject": "dbms",
            "difficulty": "beginner",
            "score": 38.0,
            "submitted_answer": "ACID makes databases safe.",
            "answer_evaluation": {
                "relevance_score": 45.0,
                "keyword_coverage_score": 30.0,
                "rubric_coverage_score": 35.0,
                "completeness_score": 40.0,
                "structure_score": 42.0,
                "matched_keywords": ["ACID"],
                "missing_concepts": ["atomicity", "isolation"],
                "practice_recommendations": ["ACID transaction properties"],
            },
            "speech_analysis": None,
        },
        {
            "order_index": 2,
            "category": "technical",
            "subject": "dbms",
            "difficulty": "beginner",
            "score": 42.0,
            "submitted_answer": "Locks prevent issues.",
            "answer_evaluation": {
                "relevance_score": 50.0,
                "keyword_coverage_score": 35.0,
                "rubric_coverage_score": 40.0,
                "completeness_score": 42.0,
                "structure_score": 44.0,
                "matched_keywords": [],
                "missing_concepts": ["isolation", "deadlock"],
                "practice_recommendations": ["Concurrency control"],
            },
            "speech_analysis": None,
        },
    ]

    result = PersonalizedFeedbackEngine.generate(
        interview_summary=interview_summary,
        question_items=question_items,
        overall_score=40.0,
        head_orientation=None,
        gesture_observations=None,
        practice_questions=[],
        progress_comparison={
            "prior_completed_interviews": 0,
            "previous_average_score": None,
            "current_score": 40.0,
            "score_delta": None,
            "trend": "insufficient_data",
            "improving_areas": [],
            "declining_areas": [],
            "subject_progress": [],
        },
    )

    assert result["interview_readiness"]["level"] == "Beginner"
    assert len(result["weaknesses"]) == 2
    assert any("isolation" in m for m in result["recurring_mistakes"])
    assert "isolation" in result["study_topics"]


def test_personalized_feedback_handles_empty_incomplete_data() -> None:
    result = PersonalizedFeedbackEngine.generate(
        interview_summary={"id": str(uuid.uuid4()), "subject": "dsa", "difficulty_level": "intermediate"},
        question_items=[],
        overall_score=None,
        head_orientation=None,
        gesture_observations=None,
        practice_questions=[],
        progress_comparison={
            "prior_completed_interviews": 0,
            "previous_average_score": None,
            "current_score": None,
            "score_delta": None,
            "trend": "insufficient_data",
            "improving_areas": [],
            "declining_areas": [],
            "subject_progress": [],
        },
    )

    assert result["overall_score"] is None
    assert result["score_trend"] == "insufficient_data"
    assert result["strengths"] == []
    assert result["weaknesses"] == []
    assert result["interview_readiness"]["level"] == "Beginner"
