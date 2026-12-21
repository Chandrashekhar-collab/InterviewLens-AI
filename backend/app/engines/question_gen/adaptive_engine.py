"""Rule-based adaptive question selection engine with subject, role, and weakness-aware ranking."""

from typing import Dict, List, Optional, Set
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException
from app.models.interview import Interview
from app.models.question import Question


class AdaptiveQuestionEngine:
    """Adaptive engine selecting the next interview question based on performance, subject, role, and gaps."""

    # Explicit scoring thresholds
    THRESHOLD_STEP_UP: float = 75.0
    THRESHOLD_STEP_DOWN: float = 50.0

    DIFFICULTY_LEVELS: List[str] = ["easy", "medium", "hard"]
    SUBJECT_DIFFICULTY_LEVELS: List[str] = ["beginner", "intermediate", "advanced"]

    DIFFICULTY_TO_CANONICAL: Dict[str, str] = {
        "easy": "easy",
        "beginner": "easy",
        "medium": "medium",
        "intermediate": "medium",
        "hard": "hard",
        "advanced": "hard",
    }

    CANONICAL_TO_SUBJECT_DIFFICULTY: Dict[str, str] = {
        "easy": "beginner",
        "medium": "intermediate",
        "hard": "advanced",
    }

    # Category sequencing template for 'mixed' interviews
    MIXED_SEQUENCE: List[str] = [
        "behavioral",    # Q1: Icebreaker / Background
        "technical",     # Q2: Core Technical
        "technical",     # Q3: Technical Architecture / In-depth
        "communication", # Q4: Articulation / Stakeholder Interaction
        "presentation",  # Q5: Pitch / Trade-off Presentation
        "hr",            # Q6+: Culture / Future Vision
    ]

    @classmethod
    def canonicalize_difficulty(cls, difficulty: Optional[str]) -> str:
        """Map beginner/intermediate/advanced and easy/medium/hard onto canonical levels."""
        return cls.DIFFICULTY_TO_CANONICAL.get((difficulty or "medium").strip().lower(), "medium")

    @classmethod
    def calculate_next_difficulty(
        cls,
        current_difficulty: str,
        previous_score: Optional[float],
    ) -> str:
        """Compute the next target difficulty based on candidate's prior answer score.

        Preserves the difficulty vocabulary ('easy/medium/hard' vs 'beginner/intermediate/advanced')
        of `current_difficulty`.
        """
        raw_curr = (current_difficulty or "medium").strip().lower()
        use_subject_labels = raw_curr in cls.SUBJECT_DIFFICULTY_LEVELS
        canonical_curr = cls.canonicalize_difficulty(raw_curr)

        if previous_score is None:
            return raw_curr if raw_curr in cls.DIFFICULTY_TO_CANONICAL else canonical_curr

        idx = cls.DIFFICULTY_LEVELS.index(canonical_curr)

        if previous_score >= cls.THRESHOLD_STEP_UP:
            next_idx = min(idx + 1, len(cls.DIFFICULTY_LEVELS) - 1)
        elif previous_score < cls.THRESHOLD_STEP_DOWN:
            next_idx = max(idx - 1, 0)
        else:
            next_idx = idx

        canonical_next = cls.DIFFICULTY_LEVELS[next_idx]
        if use_subject_labels:
            return cls.CANONICAL_TO_SUBJECT_DIFFICULTY[canonical_next]
        return canonical_next

    @classmethod
    def determine_target_category(
        cls,
        interview_type: str,
        question_order_index: int,
        subject: Optional[str] = None,
    ) -> str:
        """Determine the target category for the next question."""
        if subject:
            return "technical"
        itype = interview_type.lower()
        if itype != "mixed":
            return itype

        seq_idx = min(question_order_index - 1, len(cls.MIXED_SEQUENCE) - 1)
        return cls.MIXED_SEQUENCE[max(0, seq_idx)]

    @classmethod
    def normalize_role(cls, target_role: Optional[str]) -> str:
        """Normalize user-supplied role strings (e.g. 'Data Analyst' -> 'data_analyst')."""
        return (target_role or "general").strip().lower().replace("-", "_").replace(" ", "_")

    @classmethod
    def score_candidate_question(
        cls,
        question: Question,
        target_category: str,
        target_difficulty: str,
        target_role: str,
        weak_concepts: Optional[List[str]] = None,
        target_subject: Optional[str] = None,
    ) -> tuple[int, int, int, int, int, int]:
        """Rank candidate questions deterministically by subject, category, role, difficulty, and weakness overlap."""
        subject_match = 1 if (target_subject and getattr(question, "subject", None) == target_subject) else 0
        cat_match = 1 if question.category == target_category else 0
        diff_match = 1 if (
            cls.canonicalize_difficulty(question.difficulty) == cls.canonicalize_difficulty(target_difficulty)
        ) else 0

        role_norm = cls.normalize_role(target_role)
        q_roles = {cls.normalize_role(r) for r in (question.target_roles or [])}
        exact_role_match = 1 if role_norm in q_roles else 0
        role_applicable = 1 if (exact_role_match or "general" in q_roles) else 0

        weakness_overlap = 0
        if weak_concepts:
            q_vocab = " ".join(question.keywords or []).lower() + " " + (question.question_text or "").lower()
            for concept in weak_concepts:
                if concept and concept.lower() in q_vocab:
                    weakness_overlap += 1

        return (subject_match, cat_match, role_applicable, diff_match, exact_role_match, weakness_overlap)

    @classmethod
    async def select_next_question(
        cls,
        db: AsyncSession,
        interview: Interview,
        previous_score: Optional[float] = None,
        previous_difficulty: Optional[str] = None,
        weak_concepts: Optional[List[str]] = None,
    ) -> Question:
        """Select the optimal next question preventing duplicates within the interview."""
        attempted_ids: Set[uuid.UUID] = {
            iq.question_id for iq in interview.interview_questions
        }

        target_subject = getattr(interview, "subject", None)
        base_difficulty = previous_difficulty or interview.difficulty_level or "medium"
        target_difficulty = cls.calculate_next_difficulty(base_difficulty, previous_score)

        next_order_index = len(interview.interview_questions) + 1
        target_category = cls.determine_target_category(
            interview_type=interview.interview_type,
            question_order_index=next_order_index,
            subject=target_subject,
        )

        # If a subject is configured, first query questions strictly matching that subject
        available_questions: List[Question] = []
        if target_subject:
            subj_query = select(Question).where(
                Question.is_active == True,
                Question.subject == target_subject,
                Question.id.not_in(attempted_ids) if attempted_ids else True,
            )
            subj_res = await db.execute(subj_query)
            available_questions = list(subj_res.scalars().all())

        # Fall back to general active pool only if no unattempted subject questions remain
        if not available_questions:
            query = select(Question).where(
                Question.is_active == True,
                Question.id.not_in(attempted_ids) if attempted_ids else True,
            )
            result = await db.execute(query)
            available_questions = list(result.scalars().all())

        if not available_questions:
            raise AppException(
                status_code=400,
                message="No more available questions in question bank for this interview",
                code="NO_AVAILABLE_QUESTIONS",
            )

        best_question = max(
            available_questions,
            key=lambda q: cls.score_candidate_question(
                question=q,
                target_category=target_category,
                target_difficulty=target_difficulty,
                target_role=interview.target_role,
                weak_concepts=weak_concepts,
                target_subject=target_subject,
            ),
        )
        return best_question
