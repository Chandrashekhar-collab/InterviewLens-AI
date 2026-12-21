"""Deterministic, evidence-based personalized candidate feedback generator."""

from collections import Counter
from typing import Any, Dict, List, Optional


class PersonalizedFeedbackEngine:
    """Generates structured, evidence-backed personalized feedback after an interview."""

    @classmethod
    def _classify_readiness(
        cls,
        overall_score: Optional[float],
        question_scores: List[float],
        difficulty_level: str,
    ) -> Dict[str, Any]:
        disclaimer = (
            "This readiness classification reflects performance on the recorded mock interview "
            "questions and is not a guaranteed hiring prediction."
        )
        if overall_score is None or not question_scores:
            return {
                "level": "Beginner",
                "reasoning": (
                    "No scored answers were recorded for this interview, so readiness defaults to "
                    "Beginner until evaluated responses are available."
                ),
                "disclaimer": disclaimer,
            }

        strong_count = sum(1 for s in question_scores if s >= 75.0)
        weak_count = sum(1 for s in question_scores if s < 50.0)
        total = len(question_scores)

        if overall_score >= 80.0 and weak_count == 0:
            level = "Advanced"
            reasoning = (
                f"Overall score of {overall_score:.1f}/100 across {total} scored question(s) "
                f"at '{difficulty_level}' difficulty with {strong_count}/{total} strong responses (>=75) "
                "and no scores below 50."
            )
        elif overall_score >= 65.0:
            level = "Intermediate"
            reasoning = (
                f"Overall score of {overall_score:.1f}/100 across {total} scored question(s) "
                f"at '{difficulty_level}' difficulty shows solid foundational grasp "
                f"({strong_count}/{total} strong responses >=75), with room to sharpen depth."
            )
        elif overall_score >= 45.0:
            level = "Developing"
            reasoning = (
                f"Overall score of {overall_score:.1f}/100 across {total} scored question(s) "
                f"indicates partial concept coverage with {weak_count}/{total} response(s) below 50."
            )
        else:
            level = "Beginner"
            reasoning = (
                f"Overall score of {overall_score:.1f}/100 across {total} scored question(s) "
                f"reflects significant concept and structure gaps ({weak_count}/{total} response(s) below 50)."
            )

        return {
            "level": level,
            "reasoning": reasoning,
            "disclaimer": disclaimer,
        }

    @classmethod
    def _compute_within_interview_trend(cls, question_scores: List[float]) -> str:
        if len(question_scores) < 2:
            return "insufficient_data"
        mid = len(question_scores) // 2
        first_avg = sum(question_scores[:mid]) / len(question_scores[:mid])
        second_avg = sum(question_scores[mid:]) / len(question_scores[mid:])
        diff = second_avg - first_avg
        if diff >= 5.0:
            return "improving"
        if diff <= -5.0:
            return "declining"
        return "stable"

    @classmethod
    def _excerpt(cls, text: Optional[str], max_len: int = 140) -> Optional[str]:
        if not text:
            return None
        cleaned = " ".join(text.strip().split())
        if len(cleaned) <= max_len:
            return cleaned
        return cleaned[: max_len - 3].rstrip() + "..."

    @classmethod
    def _build_strengths(
        cls,
        question_items: List[Dict[str, Any]],
        subject: Optional[str],
    ) -> List[Dict[str, Any]]:
        strengths: List[Dict[str, Any]] = []
        for item in question_items:
            score = item.get("score")
            if score is None or score < 70.0:
                continue
            ev = item.get("answer_evaluation") or {}
            matched = list(ev.get("matched_keywords") or [])
            area = item.get("subject") or subject or item.get("category") or "general"
            excerpt = cls._excerpt(item.get("submitted_answer"))
            summary = (
                f"Q{item['order_index']} ({area}, {item['difficulty']}): scored {score:.1f}/100"
                + (f" covering {', '.join(matched[:4])}." if matched else ".")
            )
            strengths.append({
                "area": area,
                "order_index": item["order_index"],
                "score": round(score, 2),
                "matched_keywords": matched[:6],
                "evidence_excerpt": excerpt,
                "summary": summary,
            })
        return strengths

    @classmethod
    def _build_weaknesses(
        cls,
        question_items: List[Dict[str, Any]],
        subject: Optional[str],
    ) -> Dict[str, Any]:
        weaknesses: List[Dict[str, Any]] = []
        missing_counter: Counter[str] = Counter()
        low_dimension_counter: Counter[str] = Counter()

        for item in question_items:
            score = item.get("score")
            ev = item.get("answer_evaluation") or {}
            missing = list(ev.get("missing_concepts") or [])
            for m in missing:
                missing_counter[m] += 1

            for dim_key, dim_label in (
                ("relevance_score", "answer relevance"),
                ("keyword_coverage_score", "key technical terminology"),
                ("rubric_coverage_score", "rubric completeness"),
                ("completeness_score", "explanation depth"),
                ("structure_score", "answer structure"),
            ):
                val = ev.get(dim_key)
                if val is not None and val < 55.0:
                    low_dimension_counter[dim_label] += 1

            if score is not None and score < 65.0:
                area = item.get("subject") or subject or item.get("category") or "general"
                if missing:
                    reason = (
                        f"Scored {score:.1f}/100; response omitted key expected concepts "
                        f"({', '.join(missing[:4])}), lowering rubric and keyword coverage."
                    )
                elif not item.get("submitted_answer"):
                    reason = f"Scored {score:.1f}/100; no substantial answer content was recorded."
                else:
                    reason = (
                        f"Scored {score:.1f}/100; explanation lacked sufficient rubric alignment "
                        "or supporting depth."
                    )
                weaknesses.append({
                    "area": area,
                    "order_index": item["order_index"],
                    "score": round(score, 2),
                    "missing_concepts": missing[:6],
                    "reason": reason,
                })

        recurring_mistakes: List[str] = []
        for concept, cnt in missing_counter.most_common(5):
            if cnt >= 2:
                recurring_mistakes.append(
                    f"Concept '{concept}' was missed across {cnt} questions."
                )
        for dim_label, cnt in low_dimension_counter.most_common(3):
            if cnt >= 2:
                recurring_mistakes.append(
                    f"Low {dim_label} (<55/100) recurred across {cnt} evaluated answers."
                )

        return {
            "weaknesses": weaknesses,
            "recurring_mistakes": recurring_mistakes,
            "top_missing_concepts": [c for c, _ in missing_counter.most_common(8)],
        }

    @classmethod
    def _build_communication_feedback(
        cls,
        question_items: List[Dict[str, Any]],
        head_orientation: Optional[Dict[str, Any]],
        gesture_observations: Optional[Dict[str, Any]],
    ) -> Dict[str, Any]:
        rel_scores: List[float] = []
        struct_scores: List[float] = []
        comp_scores: List[float] = []
        speech_wpm: List[float] = []
        speech_fillers: List[float] = []

        for item in question_items:
            ev = item.get("answer_evaluation")
            if ev:
                if ev.get("relevance_score") is not None:
                    rel_scores.append(ev["relevance_score"])
                if ev.get("structure_score") is not None:
                    struct_scores.append(ev["structure_score"])
                if ev.get("completeness_score") is not None:
                    comp_scores.append(ev["completeness_score"])
            sp = item.get("speech_analysis")
            if sp and sp.get("processing_status") == "completed":
                if sp.get("words_per_minute") is not None:
                    speech_wpm.append(sp["words_per_minute"])
                if sp.get("filler_words_per_minute") is not None:
                    speech_fillers.append(sp["filler_words_per_minute"])

        avg_rel = round(sum(rel_scores) / len(rel_scores), 2) if rel_scores else None
        avg_struct = round(sum(struct_scores) / len(struct_scores), 2) if struct_scores else None
        avg_comp = round(sum(comp_scores) / len(comp_scores), 2) if comp_scores else None

        suggestions: List[str] = []
        if avg_rel is not None and avg_rel < 65.0:
            suggestions.append(
                "Anchor the opening sentence directly to the prompt's core requirement before adding background."
            )
        if avg_struct is not None and avg_struct < 65.0:
            suggestions.append(
                "Organize responses into clear stages: direct definition/thesis, mechanism or example, and trade-offs."
            )
        if avg_comp is not None and avg_comp < 65.0:
            suggestions.append(
                "Expand explanations with concrete edge cases, complexity/constraints, or real implementation details."
            )
        if not suggestions and (avg_rel is not None or avg_struct is not None):
            suggestions.append(
                "Maintain clear structured framing and concise transitions when tackling higher-difficulty prompts."
            )
        if not suggestions:
            suggestions.append(
                "Submit text or audio answers to evaluated questions to receive clarity and structure feedback."
            )

        telemetry_notes: List[str] = []
        if speech_wpm:
            mean_wpm = sum(speech_wpm) / len(speech_wpm)
            telemetry_notes.append(f"Measured average speaking pace: {mean_wpm:.1f} WPM.")
        if speech_fillers:
            mean_fill = sum(speech_fillers) / len(speech_fillers)
            telemetry_notes.append(f"Measured filler rate: {mean_fill:.1f} filler words/min.")
        if head_orientation and (head_orientation.get("valid_samples") or 0) > 0:
            ratio = head_orientation.get("facing_camera_ratio")
            if ratio is not None:
                telemetry_notes.append(f"Recorded camera-facing head orientation ratio: {ratio:.0%}.")
        if gesture_observations and (gesture_observations.get("total_samples") or 0) > 0:
            telemetry_notes.append(
                f"Recorded {gesture_observations['total_samples']} hand-gesture telemetry sample(s)."
            )

        if not telemetry_notes:
            telemetry_notes.append(
                "Vocal tone and body language were not assessed because no audio speech analysis "
                "or camera telemetry was recorded for this session."
            )

        return {
            "average_relevance_score": avg_rel,
            "average_structure_score": avg_struct,
            "average_clarity_completeness_score": avg_comp,
            "suggestions": suggestions,
            "telemetry_observations": telemetry_notes,
        }

    @classmethod
    def _build_learning_roadmap(
        cls,
        readiness_level: str,
        subject: Optional[str],
        top_missing_concepts: List[str],
        comm_feedback: Dict[str, Any],
    ) -> List[Dict[str, Any]]:
        focus_subject = (subject or "core interview").upper() if subject else "Core Interview"
        concepts = top_missing_concepts or ["fundamental concepts", "problem breakdown", "edge cases"]
        c1 = concepts[0]
        c2 = concepts[1] if len(concepts) > 1 else concepts[0]
        c3 = concepts[2] if len(concepts) > 2 else c1

        struct_note = (
            "Practice structured 3-part answers (thesis, example, trade-off)"
            if (comm_feedback.get("average_structure_score") or 100.0) < 70.0
            else "Refine concise executive summaries and time-boxed explanations"
        )

        return [
            {
                "day": 1,
                "focus": f"Diagnostic Review & {c1}",
                "tasks": [
                    f"Review low-scoring questions from this {focus_subject} session.",
                    f"Study core definitions and invariants for '{c1}'.",
                ],
            },
            {
                "day": 2,
                "focus": f"Concept Deep Dive: {c2}",
                "tasks": [
                    f"Write concise notes and worked examples covering '{c2}'.",
                    "Identify 2 common pitfalls or edge cases.",
                ],
            },
            {
                "day": 3,
                "focus": f"Applied Practice: {c3}",
                "tasks": [
                    f"Solve 3 targeted practice prompts involving '{c3}'.",
                    "Self-check answers against key terminology and rubrics.",
                ],
            },
            {
                "day": 4,
                "focus": "Communication & Answer Structure",
                "tasks": [
                    struct_note,
                    "Record or write 2 timed 2-minute explanations.",
                ],
            },
            {
                "day": 5,
                "focus": f"{focus_subject} Mixed Drill",
                "tasks": [
                    f"Complete a {readiness_level}-level practice set mixing concepts from Days 1–3.",
                    "Verify trade-offs and complexity/constraints are explicitly stated.",
                ],
            },
            {
                "day": 6,
                "focus": "Weakness Retest",
                "tasks": [
                    f"Re-answer the weakest prompts covering {', '.join(concepts[:3])} without notes.",
                    "Compare missing concepts against your initial attempt.",
                ],
            },
            {
                "day": 7,
                "focus": "Full Mock Interview Check-in",
                "tasks": [
                    f"Run a full {focus_subject} mock interview on InterviewLens AI.",
                    "Compare the new progress tracking delta against this baseline.",
                ],
            },
        ]

    @classmethod
    def generate(
        cls,
        interview_summary: Dict[str, Any],
        question_items: List[Dict[str, Any]],
        overall_score: Optional[float],
        head_orientation: Optional[Dict[str, Any]],
        gesture_observations: Optional[Dict[str, Any]],
        practice_questions: List[Dict[str, Any]],
        progress_comparison: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Generate a complete, evidence-grounded personalized feedback payload."""
        scored_items = [q for q in question_items if q.get("score") is not None]
        question_scores = [float(q["score"]) for q in scored_items]

        score_trend = cls._compute_within_interview_trend(question_scores)
        readiness = cls._classify_readiness(
            overall_score=overall_score,
            question_scores=question_scores,
            difficulty_level=interview_summary.get("difficulty_level", "medium"),
        )
        strengths = cls._build_strengths(question_items, interview_summary.get("subject"))
        weakness_data = cls._build_weaknesses(question_items, interview_summary.get("subject"))
        comm_feedback = cls._build_communication_feedback(
            question_items=question_items,
            head_orientation=head_orientation,
            gesture_observations=gesture_observations,
        )

        study_topics: List[str] = []
        seen_topics = set()
        for item in question_items:
            ev = item.get("answer_evaluation") or {}
            for topic in ev.get("practice_recommendations") or []:
                if topic and topic not in seen_topics:
                    seen_topics.add(topic)
                    study_topics.append(topic)
        for concept in weakness_data["top_missing_concepts"]:
            if concept not in seen_topics:
                seen_topics.add(concept)
                study_topics.append(concept)

        roadmap = cls._build_learning_roadmap(
            readiness_level=readiness["level"],
            subject=interview_summary.get("subject"),
            top_missing_concepts=weakness_data["top_missing_concepts"],
            comm_feedback=comm_feedback,
        )

        # Subject-wise breakdown for this interview
        subject_scores: Dict[str, List[float]] = {}
        for item in scored_items:
            key = item.get("subject") or interview_summary.get("subject") or item.get("category") or "general"
            subject_scores.setdefault(key, []).append(float(item["score"]))
        subject_performance = {
            k: round(sum(v) / len(v), 2) for k, v in subject_scores.items() if v
        }

        if not scored_items:
            perf_summary = (
                "No evaluated or scored answers were recorded in this interview session yet. "
                "Complete and evaluate questions to unlock detailed personalized feedback."
            )
        else:
            perf_summary = (
                f"Completed {len(scored_items)}/{len(question_items)} scored question(s) "
                f"with an overall score of {overall_score:.1f}/100 and a '{score_trend}' "
                f"within-session trajectory."
            )

        return {
            "interview_id": str(interview_summary["id"]),
            "overall_score": overall_score,
            "score_trend": score_trend,
            "performance_summary": perf_summary,
            "subject_performance": subject_performance,
            "strengths": strengths,
            "weaknesses": weakness_data["weaknesses"],
            "recurring_mistakes": weakness_data["recurring_mistakes"],
            "study_topics": study_topics[:10],
            "practice_questions": practice_questions,
            "learning_roadmap": roadmap,
            "communication_feedback": comm_feedback,
            "interview_readiness": readiness,
            "progress_tracking": progress_comparison,
            "feedback_source": "deterministic-heuristic",
        }
