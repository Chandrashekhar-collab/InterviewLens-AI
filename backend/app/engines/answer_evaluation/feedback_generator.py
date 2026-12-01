"""Evidence-backed feedback generator grounded strictly in evaluation metrics and question rubrics."""

from typing import Any, Dict, List


class FeedbackGenerator:
    """Generates structured, actionable feedback strictly supported by observed evaluation signals.

    Never fabricates LLM-generated claims; explicitly notes heuristic limitations.
    """

    _STRUCTURE_TEMPLATES: Dict[str, str] = {
        "behavioral": "Situation (context) -> Task (your responsibility) -> Action (concrete steps you took) -> Result (measurable outcome & lesson)",
        "technical": "Core Definition -> Architecture / Mechanism -> Concrete Trade-offs -> Real-World Example",
        "architecture": "Requirements & Constraints -> High-Level Components -> Data/Control Flow -> Bottlenecks, Scaling & Trade-offs",
        "communication": "Audience Context -> Key Message First -> Supporting Rationale -> Clear Alignment / Next Step",
        "presentation": "Hook / Objective -> Structured Body (2-3 Key Points) -> Trade-offs / Evidence -> Concise Takeaway",
        "hr": "Direct Motivation / Value -> Concrete Past Evidence -> Alignment with Role & Team",
    }

    @classmethod
    def _build_improved_outline(
        cls,
        category: str,
        question_text: str,
        rubric_res: Dict[str, Any],
        missing_concepts: List[str],
        star_res: Dict[str, Any],
    ) -> List[str]:
        """Build a concrete, question-grounded answer outline without inventing false facts."""
        cat = (category or "technical").lower()
        outline: List[str] = []

        if cat == "behavioral" or star_res.get("applicable"):
            missing_star = set(star_res.get("missing_components", []))
            outline.append(
                "Situation: Briefly set the project context, team size, and constraints"
                + (" (currently missing)." if "situation" in missing_star else " (covered).")
            )
            outline.append(
                "Task: State your specific responsibility and objective"
                + (" (currently missing)." if "task" in missing_star else " (covered).")
            )
            outline.append(
                "Action: Detail the exact technical or collaborative steps you personally took"
                + (" (currently missing)." if "action" in missing_star else " (covered).")
            )
            outline.append(
                "Result: Quantify the outcome (latency, reliability, delivery time) or key takeaway"
                + (" (currently missing)." if "result" in missing_star else " (covered).")
            )
        else:
            outline.append(f"Opening: Directly answer the core prompt ({question_text[:90].rstrip('.')}...).")
            missing_points = rubric_res.get("missing_points") or []
            if missing_points:
                outline.append(f"Core Explanation: Address uncovered rubric criteria — {missing_points[0]}.")
            if missing_concepts:
                outline.append(f"Key Concepts: Explicitly explain {', '.join(missing_concepts[:4])} and how they interact.")
            outline.append("Closing Example: Conclude with one concrete scenario and its trade-offs.")

        return outline

    @classmethod
    def _build_follow_up_question(
        cls,
        category: str,
        missing_concepts: List[str],
        rubric_res: Dict[str, Any],
        star_res: Dict[str, Any],
    ) -> str:
        """Generate a targeted follow-up question addressing the primary observed gap."""
        if star_res.get("applicable") and star_res.get("missing_components"):
            first_gap = star_res["missing_components"][0]
            prompts = {
                "situation": "Can you clarify the project context and constraints in that situation?",
                "task": "What was your specific individual responsibility compared to the rest of the team?",
                "action": "Walk me through the exact steps you personally took to resolve the issue.",
                "result": "What measurable outcome or impact resulted from your actions?",
            }
            return prompts.get(first_gap, "Can you elaborate on the outcome of that situation?")

        if missing_concepts:
            focus = ", ".join(missing_concepts[:2])
            return f"How does {focus} fit into your approach, and what trade-offs would you consider?"

        missing_points = rubric_res.get("missing_points") or []
        if missing_points:
            return f"Could you expand further on this aspect: {missing_points[0]}?"

        if (category or "").lower() in {"technical", "architecture"}:
            return "What failure modes or scaling bottlenecks would you monitor in production for this design?"
        return "If you faced a similar scenario again, what would you do differently?"

    @classmethod
    def generate(
        cls,
        category: str,
        question_text: str,
        overall_score: float,
        relevance_res: Dict[str, Any],
        keyword_res: Dict[str, Any],
        rubric_res: Dict[str, Any],
        completeness_res: Dict[str, Any],
        star_res: Dict[str, Any],
        structure_score: float,
    ) -> Dict[str, Any]:
        """Produce structured, evidence-backed feedback strictly from observed evaluation signals."""
        strengths: List[str] = []
        weaknesses: List[str] = []
        suggestions: List[str] = []
        practice_recommendations: List[str] = []
        practical_examples: List[str] = []
        missing_concepts: List[str] = list(keyword_res.get("missing_keywords", []))

        matched_keywords = keyword_res.get("matched_keywords", [])
        if matched_keywords:
            shown = ", ".join(matched_keywords[:5])
            strengths.append(f"Addressed relevant concepts: {shown}.")

        if relevance_res.get("score", 0.0) >= 65.0:
            strengths.append("Response stays focused on the core question prompt.")
        elif relevance_res.get("is_off_topic"):
            weaknesses.append("Response shows low topical alignment with the question prompt.")
            suggestions.append("Answer the specific question asked before adding peripheral context.")

        if rubric_res.get("score", 0.0) >= 65.0:
            strengths.append("Covered key evaluation criteria from the answer rubric.")
        elif rubric_res.get("missing_points"):
            first_missing = rubric_res["missing_points"][0]
            weaknesses.append(f"Missed rubric expectation: {first_missing}.")
            suggestions.append(f"Expand on rubric expectations such as: {first_missing}.")

        if completeness_res.get("has_reasoning_or_examples"):
            strengths.append("Included reasoning or concrete examples to support claims.")
        else:
            weaknesses.append("Lacks explicit causal reasoning or concrete examples.")
            suggestions.append("Support your points with concrete examples, trade-offs, or clear reasoning (e.g., 'because...', 'for example...').")
            if (category or "").lower() in {"technical", "architecture"}:
                practical_examples.append(
                    "Include a concrete system scenario (e.g., read/write path, failure mode, or latency vs. consistency trade-off)."
                )
            else:
                practical_examples.append(
                    "Include one specific real project example with measurable impact (e.g., time saved or error reduction)."
                )

        if completeness_res.get("needs_more_detail"):
            wc = completeness_res.get("word_count", 0)
            weaknesses.append(f"Response is brief ({wc} words) for this question's expected depth.")
            suggestions.append(
                f"Provide a fuller explanation (current response is {wc} words)."
            )

        if missing_concepts:
            shown_missing = ", ".join(missing_concepts[:5])
            weaknesses.append(f"Did not mention expected concepts: {shown_missing}.")
            suggestions.append(f"Incorporate missing expected concepts where relevant: {shown_missing}.")
            practice_recommendations.append(f"Review and practice explaining: {', '.join(missing_concepts[:3])}.")

        # Category-specific STAR feedback only when applicable
        if star_res.get("applicable"):
            components = star_res.get("components") or {}
            present_parts = [k.capitalize() for k, v in components.items() if v]
            missing_parts = [m.capitalize() for m in star_res.get("missing_components", [])]
            if len(present_parts) >= 3:
                strengths.append(f"Demonstrated STAR structure ({', '.join(present_parts)}).")
            if missing_parts:
                weaknesses.append(f"Incomplete STAR structure: missing {', '.join(missing_parts)}.")
                suggestions.append(
                    f"Strengthen behavioral STAR structure by adding: {', '.join(missing_parts)}."
                )
                practice_recommendations.append(
                    f"Rehearse framing past experiences with explicit {', '.join(missing_parts)} statements."
                )
        elif structure_score >= 70.0:
            strengths.append("Organized the response clearly across multiple structured points.")
        elif completeness_res.get("word_count", 0) > 0:
            weaknesses.append("Response organization could be clearer across distinct points.")

        if not strengths:
            strengths.append("Provided an initial response that can be expanded with deeper detail.")
        if not suggestions:
            suggestions.append("Strong coverage overall; consider quantifying impact or edge-case trade-offs.")
        if not practice_recommendations:
            practice_recommendations.append(
                f"Practice timed { (category or 'technical').lower() } responses focusing on concise trade-offs and measurable outcomes."
            )

        cat_label = (category or "technical").lower()
        better_structure = cls._STRUCTURE_TEMPLATES.get(
            cat_label,
            cls._STRUCTURE_TEMPLATES["technical"],
        )
        improved_outline = cls._build_improved_outline(
            category=cat_label,
            question_text=question_text,
            rubric_res=rubric_res,
            missing_concepts=missing_concepts,
            star_res=star_res,
        )
        follow_up_question = cls._build_follow_up_question(
            category=cat_label,
            missing_concepts=missing_concepts,
            rubric_res=rubric_res,
            star_res=star_res,
        )
        limitation_note = (
            "Evaluated using deterministic local heuristic rules (keyword/rubric overlap, "
            "completeness, and structural cues). This does not verify deep factual or code correctness."
        )

        summary = (
            f"Evaluated {cat_label} response with an overall heuristic score of {overall_score:.1f}/100 "
            f"(relevance {relevance_res['score']:.1f}, keywords {keyword_res['score']:.1f}, "
            f"rubric {rubric_res['score']:.1f}, completeness {completeness_res['score']:.1f})."
        )

        return {
            "strengths": strengths,
            "weaknesses": weaknesses,
            "missing_concepts": missing_concepts,
            "improvement_suggestions": suggestions,
            "better_answer_structure": better_structure,
            "practical_examples": practical_examples,
            "practice_recommendations": practice_recommendations,
            "improved_answer_outline": improved_outline,
            "follow_up_question": follow_up_question,
            "feedback_source": "deterministic-heuristic",
            "correctness_limitation_note": limitation_note,
            "summary": summary,
        }
