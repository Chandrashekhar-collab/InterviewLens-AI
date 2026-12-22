"""Normalizes interview and presentation reports into a structured document model."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple


class ReportDocumentBuilder:
    """Builds a unified, non-fabricated document structure for PDF and DOCX export."""

    @staticmethod
    def _fmt_dt(dt: Optional[datetime]) -> str:
        if dt is None:
            return "N/A"
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    @staticmethod
    def _fmt_score(val: Optional[float], suffix: str = "/100") -> str:
        if val is None:
            return "Unavailable"
        return f"{val:.1f}{suffix}"

    @classmethod
    def from_interview_report(
        cls,
        candidate_name: str,
        report: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Convert InterviewPerformanceReportResponse dict into exportable sections."""
        interview = report["interview"]
        fb = report.get("personalized_feedback") or {}
        comm = fb.get("communication_feedback") or {}

        candidate_info: List[Tuple[str, str]] = [
            ("Candidate Name", candidate_name),
            ("Report Type", "Interview Performance Report"),
            ("Interview ID", str(interview["id"])),
            ("Session Title", str(interview.get("title", "Interview Session"))),
            ("Date & Time", cls._fmt_dt(interview.get("completed_at") or interview.get("created_at"))),
            ("Subject / Type", str(interview.get("subject") or interview.get("interview_type") or "general")),
            ("Difficulty Level", str(interview.get("difficulty_level", "N/A"))),
        ]

        # Communication score from average relevance & structure when available
        comm_parts = [
            v for v in (comm.get("average_relevance_score"), comm.get("average_structure_score"))
            if v is not None
        ]
        comm_score = round(sum(comm_parts) / len(comm_parts), 2) if comm_parts else None

        readiness = fb.get("interview_readiness") or {}
        perf_rows: List[Tuple[str, str]] = [
            ("Overall Performance Score", cls._fmt_score(report.get("overall_interview_score"))),
            ("Communication Score", cls._fmt_score(comm_score)),
            ("Questions Evaluated", f"{report.get('total_questions_evaluated', 0)} / {report.get('total_questions_asked', 0)}"),
            ("Interview Readiness Level", str(readiness.get("level") or "Unavailable")),
        ]
        subj_perf = fb.get("subject_performance") or {}
        for subj, sc in subj_perf.items():
            perf_rows.append((f"Technical Performance ({subj})", cls._fmt_score(sc)))

        # Chart bars from actual question scores
        chart_bars: List[Tuple[str, float]] = []
        for qr in report.get("question_reports") or []:
            if qr.get("score") is not None:
                chart_bars.append((f"Q{qr['order_index']}", float(qr["score"])))

        # Speech Analysis (aggregated from any analyzed question recordings)
        speech_rows: List[Tuple[str, str]] = []
        analyzed_speeches = [
            qr["speech_analysis"]
            for qr in (report.get("question_reports") or [])
            if qr.get("speech_analysis") and qr["speech_analysis"].get("processing_status") == "completed"
        ]
        if analyzed_speeches:
            total_dur = sum(s.get("speaking_duration_seconds") or 0.0 for s in analyzed_speeches)
            total_words = sum(s.get("word_count") or 0 for s in analyzed_speeches)
            wpms = [s["words_per_minute"] for s in analyzed_speeches if s.get("words_per_minute") is not None]
            avg_wpm = round(sum(wpms) / len(wpms), 1) if wpms else None
            total_fillers = sum(s.get("total_filler_words") or 0 for s in analyzed_speeches)
            total_pauses = sum(s.get("pause_count") or 0 for s in analyzed_speeches)
            total_long_pauses = sum(s.get("long_pause_count") or 0 for s in analyzed_speeches)
            filler_agg: Dict[str, int] = {}
            for s in analyzed_speeches:
                for k, cnt in (s.get("filler_words_breakdown") or {}).items():
                    filler_agg[k] = filler_agg.get(k, 0) + int(cnt)
            breakdown_str = ", ".join(f"{k}: {v}" for k, v in filler_agg.items() if v > 0) or "None detected"
            speech_rows = [
                ("Speaking Duration", f"{total_dur:.1f} s"),
                ("Total Words Spoken", str(total_words)),
                ("Speaking Speed (WPM)", f"{avg_wpm:.1f} WPM" if avg_wpm is not None else "Unavailable"),
                ("Total Filler Words", str(total_fillers)),
                ("Filler Word Breakdown", breakdown_str),
                ("Pause Analysis", f"{total_pauses} pause(s), {total_long_pauses} long pause(s) >= 2.0s"),
            ]

        # Behavioral Analysis (only when telemetry exists)
        behavioral_rows: List[Tuple[str, str]] = []
        head = report.get("head_orientation")
        gest = report.get("gesture_observations")
        if (head and (head.get("valid_samples") or 0) > 0) or (gest and (gest.get("total_samples") or 0) > 0):
            behavioral_rows = [
                (
                    "Head Movement",
                    f"{head.get('direction_changes', 0)} direction change(s)"
                    if (head and (head.get("valid_samples") or 0) > 0)
                    else "Unavailable",
                ),
                (
                    "Camera-Facing Frequency",
                    f"{head['facing_camera_ratio']:.0%}"
                    if (head and head.get("facing_camera_ratio") is not None)
                    else "Unavailable",
                ),
                (
                    "Hand Gesture Activity",
                    f"{gest.get('total_gesture_events', 0)} event(s), {gest.get('movement_observations_count', 0)} movement(s)"
                    if (gest and (gest.get("total_samples") or 0) > 0)
                    else "Unavailable",
                ),
                ("Body Movement", "Unavailable (not supported by current telemetry)"),
                ("Posture Consistency", "Unavailable (not supported by current telemetry)"),
            ]

        # Personalized Feedback
        strengths = [s.get("summary") or str(s) for s in (fb.get("strengths") or [])] or list(report.get("strengths") or [])
        weaknesses = [w.get("reason") or str(w) for w in (fb.get("weaknesses") or [])] or list(report.get("weaknesses") or [])
        missing_concepts: List[str] = []
        for qr in report.get("question_reports") or []:
            ev = qr.get("answer_evaluation") or {}
            for mc in ev.get("missing_concepts") or []:
                if mc not in missing_concepts:
                    missing_concepts.append(mc)

        study_recs = list(fb.get("study_topics") or report.get("recommended_practice_topics") or [])
        roadmap = [
            f"Day {d['day']}: {d['focus']} - {'; '.join(d.get('tasks') or [])}"
            for d in (fb.get("learning_roadmap") or [])
        ]
        suggestions = list(comm.get("suggestions") or []) + list(report.get("improvement_suggestions") or [])

        final_summary = [
            str(fb.get("performance_summary") or "Interview completed."),
            str(readiness.get("reasoning") or ""),
            str(readiness.get("disclaimer") or ""),
        ]
        final_summary = [line for line in final_summary if line]

        return {
            "report_title": "InterviewLens AI - Interview Performance Report",
            "generated_at": cls._fmt_dt(datetime.now(timezone.utc)),
            "candidate_info": candidate_info,
            "performance_summary": perf_rows,
            "chart_title": "Question Scores (0-100)" if chart_bars else None,
            "chart_bars": chart_bars,
            "speech_analysis": speech_rows,
            "behavioral_analysis": behavioral_rows,
            "personalized_feedback": {
                "strengths": strengths,
                "weaknesses": weaknesses,
                "missing_concepts": missing_concepts,
                "study_recommendations": study_recs,
                "learning_roadmap": roadmap,
                "improvement_suggestions": suggestions[:8],
            },
            "final_summary": {
                "overall_evaluation": final_summary,
                "areas_requiring_improvement": weaknesses[:5] or missing_concepts[:5],
                "future_recommendations": (study_recs[:4] + suggestions[:4])[:6],
            },
        }

    @classmethod
    def from_presentation_report(
        cls,
        candidate_name: str,
        report: Dict[str, Any],
    ) -> Dict[str, Any]:
        """Convert PresentationReportResponse dict into exportable sections."""
        pres = report["presentation"]
        candidate_info: List[Tuple[str, str]] = [
            ("Candidate Name", candidate_name),
            ("Report Type", "Presentation Performance Report"),
            ("Presentation ID", str(pres["id"])),
            ("Session Title", str(pres.get("title", "Presentation Session"))),
            ("Date & Time", cls._fmt_dt(pres.get("completed_at") or pres.get("created_at"))),
            ("Topic / Subject", str(pres.get("topic", "N/A"))),
            ("Target Audience", str(pres.get("target_audience", "N/A"))),
        ]

        perf_rows: List[Tuple[str, str]] = [
            ("Overall Presentation Score", cls._fmt_score(report.get("overall_presentation_score"))),
            ("Communication Score", cls._fmt_score(report.get("communication_score"))),
            ("Speech Fluency Score", cls._fmt_score(report.get("speech_fluency_score"))),
            ("Body Language Score", cls._fmt_score(report.get("body_language_score"))),
            ("Presentation Delivery Score", cls._fmt_score(report.get("presentation_delivery_score"))),
            (
                "Slide Coverage",
                f"{report.get('slides_covered_count', 0)} / {report.get('total_slides_count', 0)} "
                f"({(report.get('slide_coverage_ratio') or 0.0):.0%})",
            ),
        ]

        chart_bars: List[Tuple[str, float]] = []
        for label, key in (
            ("Overall", "overall_presentation_score"),
            ("Comm", "communication_score"),
            ("Fluency", "speech_fluency_score"),
            ("Body", "body_language_score"),
            ("Delivery", "presentation_delivery_score"),
        ):
            if report.get(key) is not None:
                chart_bars.append((label, float(report[key])))

        # Speech Analysis
        speech_rows: List[Tuple[str, str]] = []
        sm = report.get("speech_metrics")
        sa = report.get("speech_analysis")
        if sm:
            bd = sm.get("filler_words_breakdown") or {}
            bd_str = ", ".join(f"{k}: {v}" for k, v in bd.items()) if bd else "None"
            long_p = sm.get("long_pauses_count")
            total_p = sa.get("pause_count") if sa else None
            pause_str = (
                f"{total_p} pause(s), {long_p} long pause(s) >= 2.0s"
                if total_p is not None and long_p is not None
                else (f"{long_p} long pause(s) >= 2.0s" if long_p is not None else "Unavailable")
            )
            speech_rows = [
                ("Speaking Duration", f"{sm['total_speaking_duration_seconds']:.1f} s" if sm.get("total_speaking_duration_seconds") is not None else "Unavailable"),
                ("Total Words Spoken", str(sm.get("total_words_spoken")) if sm.get("total_words_spoken") is not None else "Unavailable"),
                ("Speaking Speed (WPM)", f"{sm['speaking_speed_wpm']:.1f} WPM" if sm.get("speaking_speed_wpm") is not None else "Unavailable"),
                ("Total Filler Words", str(sm.get("filler_word_count")) if sm.get("filler_word_count") is not None else "Unavailable"),
                ("Individual Filler Breakdown", bd_str),
                ("Pause Analysis", pause_str),
            ]

        # Behavioral Analysis
        bm = report.get("behavioral_metrics") or {}
        behavioral_rows: List[Tuple[str, str]] = [
            (
                "Head Movement",
                f"{bm['head_movement_count']} direction change(s)"
                if bm.get("head_movement_count") is not None
                else "Unavailable",
            ),
            (
                "Camera-Facing Frequency",
                f"{bm['camera_facing_frequency']:.0%}"
                if bm.get("camera_facing_frequency") is not None
                else "Unavailable",
            ),
            (
                "Hand Gesture Activity",
                f"{bm.get('hand_gesture_count', 0)} event(s), {bm.get('hand_activity_count', 0)} movement(s)"
                if bm.get("gesture_tracking_status") == "available"
                else "Unavailable",
            ),
            ("Body Movement", str(bm.get("body_movement_status", "unavailable")).capitalize()),
            ("Posture Consistency", str(bm.get("posture_status", "unavailable")).capitalize()),
        ]

        strengths = list(report.get("strengths") or [])
        weaknesses = list(report.get("weaknesses") or [])
        recs = list(report.get("recommendations") or report.get("improvement_suggestions") or [])

        overall_eval = [
            f"Presentation '{pres.get('title', '')}' completed with {report.get('slides_covered_count', 0)}/{report.get('total_slides_count', 0)} slides covered.",
        ]
        if report.get("overall_presentation_score") is not None:
            overall_eval.append(f"Overall Presentation Score: {report['overall_presentation_score']:.1f}/100.")
        if report.get("missing_metrics"):
            overall_eval.append(f"Uncollected/unavailable modalities: {', '.join(report['missing_metrics'])}.")

        return {
            "report_title": "InterviewLens AI - Presentation Performance Report",
            "generated_at": cls._fmt_dt(datetime.now(timezone.utc)),
            "candidate_info": candidate_info,
            "performance_summary": perf_rows,
            "chart_title": "Presentation Scores (0-100)" if chart_bars else None,
            "chart_bars": chart_bars,
            "speech_analysis": speech_rows,
            "behavioral_analysis": behavioral_rows,
            "personalized_feedback": {
                "strengths": strengths,
                "weaknesses": weaknesses,
                "missing_concepts": [],
                "study_recommendations": [],
                "learning_roadmap": [],
                "improvement_suggestions": recs,
            },
            "final_summary": {
                "overall_evaluation": overall_eval,
                "areas_requiring_improvement": weaknesses,
                "future_recommendations": recs,
            },
        }
