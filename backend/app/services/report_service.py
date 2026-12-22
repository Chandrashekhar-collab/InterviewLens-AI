"""Consolidated interview performance report service."""

from datetime import timezone
from typing import Any, Dict, List, Optional, Tuple
import uuid
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import BadRequestException, ForbiddenException, NotFoundException
from app.engines.feedback import PersonalizedFeedbackEngine
from app.engines.reporting import DocxReportGenerator, PdfReportGenerator, ReportDocumentBuilder
from app.models.interview import Interview
from app.models.interview_question import InterviewQuestion
from app.models.presentation import PresentationSession
from app.models.question import Question
from app.models.recording import AudioRecording
from app.models.telemetry import GestureObservationRecord, HeadOrientationRecord
from app.models.user import User
from app.schemas.audio import SpeechReportResponse
from app.schemas.evaluation import AnswerEvaluationResponse
from app.schemas.interview import InterviewResponse
from app.schemas.report import (
    AdaptiveQuestionHistoryItem,
    CandidateProgressCardResponse,
    ChartSeriesPoint,
    HistoricalComparisonSummary,
    InterviewPerformanceReportResponse,
    PersonalizedFeedbackReport,
    PieSlice,
    ProgressSessionItem,
    QuestionPerformanceItem,
    ReportChartData,
)
from app.schemas.telemetry import (
    GestureObservationSummaryResponse,
    HeadOrientationSummaryResponse,
)
from app.services.audio_service import AudioService


class ReportService:
    """Builds and persists consolidated interview performance reports from existing DB records."""

    @classmethod
    def _deduplicate(cls, items: List[str]) -> List[str]:
        seen = set()
        result: List[str] = []
        for item in items:
            if item and item not in seen:
                seen.add(item)
                result.append(item)
        return result

    @classmethod
    def _build_pie_slices(cls, counts: Dict[str, int]) -> List[PieSlice]:
        """Convert integer category counts into normalized PieSlice entries."""
        total = sum(v for v in counts.values() if v > 0)
        if total == 0:
            return []
        slices: List[PieSlice] = []
        for label, val in counts.items():
            if val > 0:
                slices.append(
                    PieSlice(
                        label=label,
                        value=val,
                        percentage=round((val / total) * 100.0, 2),
                    )
                )
        return slices

    @classmethod
    def _build_report_charts(
        cls,
        question_reports: List[QuestionPerformanceItem],
    ) -> ReportChartData:
        """Build Bar and Pie chart datasets from a single interview's question reports."""
        question_scores_bar: List[ChartSeriesPoint] = []
        cat_counts: Dict[str, int] = {}
        band_counts: Dict[str, int] = {
            "Strong (>=75)": 0,
            "Moderate (50-74.9)": 0,
            "Needs Work (<50)": 0,
        }
        dim_totals: Dict[str, List[float]] = {
            "Relevance": [],
            "Keyword Coverage": [],
            "Rubric Coverage": [],
            "Completeness": [],
            "Structure": [],
        }
        filler_counts: Dict[str, int] = {}

        for item in question_reports:
            cat_counts[item.category] = cat_counts.get(item.category, 0) + 1
            if item.score is not None:
                question_scores_bar.append(
                    ChartSeriesPoint(
                        label=f"Q{item.order_index}",
                        value=round(item.score, 2),
                        category=item.category,
                        difficulty=item.difficulty,
                    )
                )
                if item.score >= 75.0:
                    band_counts["Strong (>=75)"] += 1
                elif item.score >= 50.0:
                    band_counts["Moderate (50-74.9)"] += 1
                else:
                    band_counts["Needs Work (<50)"] += 1

            if item.answer_evaluation is not None:
                ev = item.answer_evaluation
                dim_totals["Relevance"].append(ev.relevance_score)
                dim_totals["Keyword Coverage"].append(ev.keyword_coverage_score)
                dim_totals["Rubric Coverage"].append(ev.rubric_coverage_score)
                dim_totals["Completeness"].append(ev.completeness_score)
                dim_totals["Structure"].append(ev.structure_score)

            if item.speech_analysis is not None and item.speech_analysis.filler_words_breakdown:
                for word, cnt in item.speech_analysis.filler_words_breakdown.items():
                    if cnt > 0:
                        filler_counts[word] = filler_counts.get(word, 0) + cnt

        evaluation_dimensions_bar = [
            ChartSeriesPoint(label=dim, value=round(sum(vals) / len(vals), 2))
            for dim, vals in dim_totals.items()
            if vals
        ]

        return ReportChartData(
            question_scores_bar=question_scores_bar,
            evaluation_dimensions_bar=evaluation_dimensions_bar,
            category_distribution_pie=cls._build_pie_slices(cat_counts),
            score_band_pie=cls._build_pie_slices(band_counts),
            speech_filler_pie=cls._build_pie_slices(filler_counts),
        )

    @classmethod
    async def generate_interview_report(
        cls,
        db: AsyncSession,
        interview_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> InterviewPerformanceReportResponse:
        """Compile a consolidated interview performance report with ownership validation."""
        query = (
            select(Interview)
            .where(Interview.id == interview_id)
            .options(
                selectinload(Interview.interview_questions).selectinload(InterviewQuestion.question),
                selectinload(Interview.interview_questions).selectinload(InterviewQuestion.answer_evaluation),
                selectinload(Interview.recordings).selectinload(AudioRecording.speech_analysis),
            )
        )
        res = await db.execute(query)
        interview = res.scalar_one_or_none()

        if not interview:
            raise NotFoundException("Interview session not found")
        if interview.user_id != user_id:
            raise ForbiddenException("You do not have access to this interview session")

        recording_by_iq: Dict[uuid.UUID, AudioRecording] = {}
        for rec in sorted(interview.recordings, key=lambda r: r.created_at):
            if rec.interview_question_id is not None:
                recording_by_iq[rec.interview_question_id] = rec

        question_reports: List[QuestionPerformanceItem] = []
        adaptive_history: List[AdaptiveQuestionHistoryItem] = []
        scored_values: List[float] = []
        fluency_values: List[float] = []
        all_strengths: List[str] = []
        all_weaknesses: List[str] = []
        all_suggestions: List[str] = []
        all_practice_topics: List[str] = []

        for iq in sorted(interview.interview_questions, key=lambda q: q.order_index):
            eval_obj = iq.answer_evaluation
            eval_schema = AnswerEvaluationResponse.model_validate(eval_obj) if eval_obj else None

            rec = recording_by_iq.get(iq.id)
            speech_schema: Optional[SpeechReportResponse] = None
            if rec and rec.speech_analysis:
                speech_schema = AudioService.build_speech_report(rec.id, rec.speech_analysis)
                if speech_schema.fluency_score is not None:
                    fluency_values.append(speech_schema.fluency_score)

            submitted_answer: Optional[str] = None
            if eval_obj and eval_obj.submitted_answer_text:
                submitted_answer = eval_obj.submitted_answer_text
            elif rec and rec.speech_analysis and rec.speech_analysis.transcription:
                submitted_answer = rec.speech_analysis.transcription

            if iq.score is not None:
                scored_values.append(iq.score)

            if eval_obj:
                all_strengths.extend(eval_obj.strengths or [])
                all_weaknesses.extend(eval_obj.weaknesses or [])
                all_practice_topics.extend(eval_obj.practice_recommendations or [])
                if eval_obj.missing_concepts:
                    all_weaknesses.append(
                        f"Q{iq.order_index} missing concepts: {', '.join(eval_obj.missing_concepts[:5])}"
                    )
                if eval_obj.star_evaluation and eval_obj.star_evaluation.get("missing_components"):
                    missing_star = ", ".join(
                        c.capitalize() for c in eval_obj.star_evaluation["missing_components"]
                    )
                    all_weaknesses.append(f"Q{iq.order_index} missing STAR components: {missing_star}")
                all_suggestions.extend(eval_obj.improvement_suggestions or [])

            if speech_schema and speech_schema.processing_status == "completed":
                if (speech_schema.filler_words_per_minute or 0.0) > 6.0:
                    all_suggestions.append(
                        f"Q{iq.order_index} delivery: reduce filler words ({speech_schema.filler_words_per_minute:.1f}/min)."
                    )
                if (speech_schema.long_pause_count or 0) >= 2:
                    all_suggestions.append(
                        f"Q{iq.order_index} delivery: minimize extended pauses ({speech_schema.long_pause_count} pauses >= 2s)."
                    )

            cat_name = iq.question.category if iq.question else "unknown"
            diff_name = iq.question.difficulty if iq.question else "unknown"

            adaptive_history.append(
                AdaptiveQuestionHistoryItem(
                    order_index=iq.order_index,
                    question_id=iq.question_id,
                    category=cat_name,
                    difficulty=diff_name,
                    score=iq.score,
                )
            )
            question_reports.append(
                QuestionPerformanceItem(
                    interview_question_id=iq.id,
                    order_index=iq.order_index,
                    question_id=iq.question_id,
                    category=cat_name,
                    difficulty=diff_name,
                    question_text=iq.question.question_text if iq.question else "",
                    is_answered=iq.is_answered,
                    score=iq.score,
                    submitted_answer=submitted_answer,
                    answer_evaluation=eval_schema,
                    speech_analysis=speech_schema,
                )
            )

        # Fetch latest head-orientation & gesture telemetry for this interview
        head_res = await db.execute(
            select(HeadOrientationRecord)
            .where(HeadOrientationRecord.interview_id == interview.id)
            .order_by(HeadOrientationRecord.created_at.desc())
            .limit(1)
        )
        head_rec = head_res.scalar_one_or_none()
        head_schema = HeadOrientationSummaryResponse.model_validate(head_rec) if head_rec else None

        gesture_res = await db.execute(
            select(GestureObservationRecord)
            .where(GestureObservationRecord.interview_id == interview.id)
            .order_by(GestureObservationRecord.created_at.desc())
            .limit(1)
        )
        gesture_rec = gesture_res.scalar_one_or_none()
        gesture_schema = (
            GestureObservationSummaryResponse.model_validate(gesture_rec) if gesture_rec else None
        )

        missing_metrics: List[str] = []
        if not fluency_values:
            missing_metrics.append("speech_analysis")
        if head_schema is None or head_schema.valid_samples == 0:
            missing_metrics.append("head_orientation")
        if gesture_schema is None or gesture_schema.total_samples == 0:
            missing_metrics.append("gesture_observations")

        overall_score = round(sum(scored_values) / len(scored_values), 2) if scored_values else None
        avg_fluency = round(sum(fluency_values) / len(fluency_values), 2) if fluency_values else None

        session_duration_seconds: Optional[int] = None
        if interview.started_at and interview.completed_at:
            s_at = (
                interview.started_at
                if interview.started_at.tzinfo is not None
                else interview.started_at.replace(tzinfo=timezone.utc)
            )
            c_at = (
                interview.completed_at
                if interview.completed_at.tzinfo is not None
                else interview.completed_at.replace(tzinfo=timezone.utc)
            )
            session_duration_seconds = max(0, int((c_at - s_at).total_seconds()))

        # Historical comparison against prior completed interviews (subject-scoped when subject is set)
        prior_filters = [
            Interview.user_id == user_id,
            Interview.id != interview.id,
            Interview.status == "completed",
        ]
        if interview.subject is not None:
            prior_filters.append(Interview.subject == interview.subject)

        prior_res = await db.execute(
            select(Interview)
            .where(*prior_filters)
            .options(selectinload(Interview.interview_questions))
        )
        prior_interviews = list(prior_res.scalars().all())
        prior_scores: List[float] = []
        for prior in prior_interviews:
            q_scores = [q.score for q in prior.interview_questions if q.score is not None]
            if q_scores:
                prior_scores.append(sum(q_scores) / len(q_scores))

        historical_comparison: Optional[HistoricalComparisonSummary] = None
        if prior_interviews:
            prior_avg = round(sum(prior_scores) / len(prior_scores), 2) if prior_scores else None
            delta = (
                round(overall_score - prior_avg, 2)
                if (overall_score is not None and prior_avg is not None)
                else None
            )
            historical_comparison = HistoricalComparisonSummary(
                prior_completed_interviews=len(prior_interviews),
                prior_average_score=prior_avg,
                score_delta=delta,
            )

        interview_summary = InterviewResponse(
            id=interview.id,
            user_id=interview.user_id,
            title=interview.title,
            target_role=interview.target_role,
            subject=interview.subject,
            interview_type=interview.interview_type,
            difficulty_level=interview.difficulty_level,
            experience_level=interview.experience_level,
            total_questions=interview.total_questions,
            status=interview.status,
            current_question_index=interview.current_question_index,
            started_at=interview.started_at,
            completed_at=interview.completed_at,
            created_at=interview.created_at,
            questions_answered_count=sum(1 for q in interview.interview_questions if q.is_answered),
        )

        report_charts = cls._build_report_charts(question_reports)

        # Build detailed personalized feedback grounded in actual answers & prior sessions
        all_completed_res = await db.execute(
            select(Interview)
            .where(
                Interview.user_id == user_id,
                Interview.id != interview.id,
                Interview.status == "completed",
            )
            .options(selectinload(Interview.interview_questions))
        )
        all_prior_completed = list(all_completed_res.scalars().all())
        progress_tracking = cls._build_progress_tracking(
            interview=interview,
            overall_score=overall_score,
            question_reports=question_reports,
            prior_completed=all_prior_completed,
        )
        practice_questions = await cls._fetch_practice_questions(
            db=db,
            interview=interview,
            question_reports=question_reports,
        )
        q_items_payload: List[Dict[str, Any]] = []
        for iq_obj, qr in zip(
            sorted(interview.interview_questions, key=lambda q: q.order_index),
            question_reports,
        ):
            q_items_payload.append({
                "order_index": qr.order_index,
                "category": qr.category,
                "subject": iq_obj.question.subject if iq_obj.question else interview.subject,
                "difficulty": qr.difficulty,
                "score": qr.score,
                "submitted_answer": qr.submitted_answer,
                "answer_evaluation": qr.answer_evaluation.model_dump() if qr.answer_evaluation else None,
                "speech_analysis": qr.speech_analysis.model_dump() if qr.speech_analysis else None,
            })

        feedback_dict = PersonalizedFeedbackEngine.generate(
            interview_summary=interview_summary.model_dump(),
            question_items=q_items_payload,
            overall_score=overall_score,
            head_orientation=head_schema.model_dump() if head_schema else None,
            gesture_observations=gesture_schema.model_dump() if gesture_schema else None,
            practice_questions=practice_questions,
            progress_comparison=progress_tracking,
        )
        personalized_feedback = PersonalizedFeedbackReport.model_validate(feedback_dict)

        report = InterviewPerformanceReportResponse(
            interview=interview_summary,
            overall_interview_score=overall_score,
            average_fluency_score=avg_fluency,
            session_duration_seconds=session_duration_seconds,
            total_questions_asked=len(interview.interview_questions),
            total_questions_answered=sum(1 for q in interview.interview_questions if q.is_answered),
            total_questions_evaluated=sum(
                1 for q in interview.interview_questions if q.answer_evaluation is not None
            ),
            question_reports=question_reports,
            adaptive_question_history=adaptive_history,
            head_orientation=head_schema,
            gesture_observations=gesture_schema,
            missing_metrics=missing_metrics,
            strengths=cls._deduplicate(all_strengths),
            weaknesses=cls._deduplicate(all_weaknesses),
            improvement_suggestions=cls._deduplicate(all_suggestions),
            recommended_practice_topics=cls._deduplicate(all_practice_topics),
            historical_comparison=historical_comparison,
            chart_data=report_charts,
            personalized_feedback=personalized_feedback,
        )

        if interview.status == "completed":
            interview.persisted_report = report.model_dump(mode="json")
            await db.commit()

        return report

    @classmethod
    def _build_progress_tracking(
        cls,
        interview: Interview,
        overall_score: Optional[float],
        question_reports: List[QuestionPerformanceItem],
        prior_completed: List[Interview],
    ) -> Dict[str, Any]:
        """Compare current interview against prior completed sessions and per-subject baselines."""
        prior_by_subject: Dict[str, List[float]] = {}
        all_prior_scores: List[float] = []

        for prior in prior_completed:
            q_scores = [q.score for q in prior.interview_questions if q.score is not None]
            if not q_scores:
                continue
            avg_prior = sum(q_scores) / len(q_scores)
            all_prior_scores.append(avg_prior)
            subj = prior.subject or prior.interview_type
            prior_by_subject.setdefault(subj, []).append(avg_prior)

        current_subj = interview.subject or interview.interview_type
        prior_avg = (
            round(sum(all_prior_scores) / len(all_prior_scores), 2) if all_prior_scores else None
        )
        score_delta = (
            round(overall_score - prior_avg, 2)
            if (overall_score is not None and prior_avg is not None)
            else None
        )

        if score_delta is None:
            trend = "insufficient_data"
        elif score_delta >= 3.0:
            trend = "improving"
        elif score_delta <= -3.0:
            trend = "declining"
        else:
            trend = "stable"

        improving_areas: List[str] = []
        declining_areas: List[str] = []
        subject_progress: List[Dict[str, Any]] = []

        all_subjects = sorted(set(prior_by_subject.keys()) | {current_subj})
        for subj in all_subjects:
            prev_vals = prior_by_subject.get(subj, [])
            prev_s_avg = round(sum(prev_vals) / len(prev_vals), 2) if prev_vals else None
            curr_val = overall_score if subj == current_subj else None
            s_delta = (
                round(curr_val - prev_s_avg, 2)
                if (curr_val is not None and prev_s_avg is not None)
                else None
            )
            if s_delta is not None:
                if s_delta >= 3.0:
                    improving_areas.append(f"{subj} (+{s_delta:.1f} vs prior avg)")
                elif s_delta <= -3.0:
                    declining_areas.append(f"{subj} ({s_delta:.1f} vs prior avg)")

            subject_progress.append({
                "subject": subj,
                "previous_average_score": prev_s_avg,
                "current_score": curr_val,
                "score_delta": s_delta,
                "completed_sessions": len(prev_vals) + (1 if (subj == current_subj and interview.status == "completed") else 0),
            })

        return {
            "prior_completed_interviews": len(prior_completed),
            "previous_average_score": prior_avg,
            "current_score": overall_score,
            "score_delta": score_delta,
            "trend": trend,
            "improving_areas": improving_areas,
            "declining_areas": declining_areas,
            "subject_progress": subject_progress,
        }

    @classmethod
    async def _fetch_practice_questions(
        cls,
        db: AsyncSession,
        interview: Interview,
        question_reports: List[QuestionPerformanceItem],
        limit: int = 3,
    ) -> List[Dict[str, Any]]:
        """Suggest up to `limit` unattempted active questions from the question bank."""
        attempted_ids = {q.question_id for q in question_reports}
        stmt = select(Question).where(Question.is_active == True)  # noqa: E712
        if interview.subject:
            stmt = stmt.where(Question.subject == interview.subject)
        elif interview.interview_type and interview.interview_type != "mixed":
            stmt = stmt.where(Question.category == interview.interview_type)
        if attempted_ids:
            stmt = stmt.where(Question.id.not_in(attempted_ids))

        res = await db.execute(stmt.limit(limit))
        rows = list(res.scalars().all())
        return [
            {
                "question_id": str(q.id),
                "subject": q.subject,
                "category": q.category,
                "difficulty": q.difficulty,
                "question_text": q.question_text,
            }
            for q in rows
        ]

    @classmethod
    async def get_personalized_feedback(
        cls,
        db: AsyncSession,
        interview_id: uuid.UUID,
        user_id: uuid.UUID,
    ) -> PersonalizedFeedbackReport:
        """Retrieve stored personalized feedback for a completed interview, or generate & persist it."""
        res = await db.execute(select(Interview).where(Interview.id == interview_id))
        interview = res.scalar_one_or_none()
        if not interview:
            raise NotFoundException("Interview session not found")
        if interview.user_id != user_id:
            raise ForbiddenException("You do not have access to this interview session")

        if (
            interview.status == "completed"
            and isinstance(interview.persisted_report, dict)
            and interview.persisted_report.get("personalized_feedback")
        ):
            return PersonalizedFeedbackReport.model_validate(
                interview.persisted_report["personalized_feedback"]
            )

        report = await cls.generate_interview_report(db=db, interview_id=interview_id, user_id=user_id)
        if report.personalized_feedback is None:
            raise NotFoundException("Personalized feedback could not be generated")
        return report.personalized_feedback

    @classmethod
    async def list_user_feedback_reports(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
        limit: int = 20,
    ) -> List[PersonalizedFeedbackReport]:
        """Return personalized feedback reports for a candidate's completed interviews."""
        res = await db.execute(
            select(Interview)
            .where(Interview.user_id == user_id, Interview.status == "completed")
            .order_by(Interview.completed_at.desc(), Interview.created_at.desc())
            .limit(limit)
        )
        completed = list(res.scalars().all())
        reports: List[PersonalizedFeedbackReport] = []
        for interview in completed:
            if (
                isinstance(interview.persisted_report, dict)
                and interview.persisted_report.get("personalized_feedback")
            ):
                reports.append(
                    PersonalizedFeedbackReport.model_validate(
                        interview.persisted_report["personalized_feedback"]
                    )
                )
            else:
                reports.append(
                    await cls.get_personalized_feedback(db=db, interview_id=interview.id, user_id=user_id)
                )
        return reports

    @classmethod
    async def generate_downloadable_report(
        cls,
        db: AsyncSession,
        report_id: uuid.UUID,
        user: User,
        file_format: str,
    ) -> Tuple[bytes, str, str]:
        """Generate a PDF or DOCX report for an owned completed interview or presentation."""
        fmt = (file_format or "").strip().lower()
        if fmt not in {"pdf", "docx"}:
            raise BadRequestException("Unsupported report format. Supported formats are: pdf, docx")

        int_res = await db.execute(select(Interview).where(Interview.id == report_id))
        interview = int_res.scalar_one_or_none()
        if interview is not None:
            if interview.user_id != user.id:
                raise ForbiddenException("You do not have access to this report")
            if interview.status != "completed":
                raise BadRequestException("Report download is only available for completed interviews")
            report_obj = await cls.generate_interview_report(
                db=db, interview_id=interview.id, user_id=user.id
            )
            doc = ReportDocumentBuilder.from_interview_report(
                candidate_name=user.full_name,
                report=report_obj.model_dump(),
            )
            kind = "interview"
        else:
            pres_res = await db.execute(
                select(PresentationSession).where(PresentationSession.id == report_id)
            )
            presentation = pres_res.scalar_one_or_none()
            if presentation is None:
                raise NotFoundException("Report not found")
            if presentation.user_id != user.id:
                raise ForbiddenException("You do not have access to this report")
            if presentation.status != "completed":
                raise BadRequestException("Report download is only available for completed presentations")
            from app.services.presentation_service import PresentationService

            pres_report = await PresentationService.get_presentation_report(
                db=db, presentation_id=presentation.id, user_id=user.id
            )
            doc = ReportDocumentBuilder.from_presentation_report(
                candidate_name=user.full_name,
                report=pres_report.model_dump(),
            )
            kind = "presentation"

        short_id = str(report_id).split("-")[0]
        if fmt == "pdf":
            content = PdfReportGenerator.generate(doc)
            media_type = "application/pdf"
            filename = f"interviewlens-{kind}-{short_id}-report.pdf"
        else:
            content = DocxReportGenerator.generate(doc)
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            filename = f"interviewlens-{kind}-{short_id}-report.docx"

        return content, media_type, filename

    @classmethod
    async def get_candidate_progress_card(
        cls,
        db: AsyncSession,
        user_id: uuid.UUID,
    ) -> CandidateProgressCardResponse:
        """Build candidate progress card with Bar & Pie chart datasets across all sessions."""
        int_res = await db.execute(
            select(Interview)
            .where(Interview.user_id == user_id)
            .options(
                selectinload(Interview.interview_questions),
                selectinload(Interview.recordings).selectinload(AudioRecording.speech_analysis),
            )
            .order_by(Interview.created_at.asc())
        )
        interviews = list(int_res.scalars().all())

        pres_res = await db.execute(
            select(PresentationSession).where(PresentationSession.user_id == user_id)
        )
        presentations = list(pres_res.scalars().all())

        completed_interviews = [i for i in interviews if i.status == "completed"]
        completed_presentations = [p for p in presentations if p.status == "completed"]

        session_scores: List[float] = []
        fluency_scores: List[float] = []
        subject_score_lists: Dict[str, List[float]] = {}
        subject_counts: Dict[str, int] = {}
        trend_bar: List[ChartSeriesPoint] = []
        band_counts: Dict[str, int] = {
            "Strong (>=75)": 0,
            "Moderate (50-74.9)": 0,
            "Needs Work (<50)": 0,
        }
        recent_sessions: List[ProgressSessionItem] = []

        for idx, interview in enumerate(completed_interviews, start=1):
            q_scores = [q.score for q in interview.interview_questions if q.score is not None]
            avg_s = round(sum(q_scores) / len(q_scores), 2) if q_scores else None
            subj_label = interview.subject or interview.interview_type
            subject_counts[subj_label] = subject_counts.get(subj_label, 0) + 1

            if avg_s is not None:
                session_scores.append(avg_s)
                subject_score_lists.setdefault(subj_label, []).append(avg_s)
                trend_bar.append(
                    ChartSeriesPoint(
                        label=f"Session {idx}",
                        value=avg_s,
                        category=subj_label,
                        difficulty=interview.difficulty_level,
                    )
                )

            for qs in q_scores:
                if qs >= 75.0:
                    band_counts["Strong (>=75)"] += 1
                elif qs >= 50.0:
                    band_counts["Moderate (50-74.9)"] += 1
                else:
                    band_counts["Needs Work (<50)"] += 1

            for rec in interview.recordings:
                if rec.speech_analysis:
                    fl = AudioService.compute_fluency_score(rec.speech_analysis)
                    if fl is not None:
                        fluency_scores.append(fl)

            recent_sessions.append(
                ProgressSessionItem(
                    interview_id=interview.id,
                    title=interview.title,
                    subject=interview.subject,
                    interview_type=interview.interview_type,
                    difficulty_level=interview.difficulty_level,
                    overall_score=avg_s,
                    completed_at=interview.completed_at,
                )
            )

        subject_averages = {
            subj: round(sum(vals) / len(vals), 2)
            for subj, vals in subject_score_lists.items()
            if vals
        }
        subject_performance_bar = [
            ChartSeriesPoint(label=subj, value=avg, category=subj)
            for subj, avg in subject_averages.items()
        ]

        return CandidateProgressCardResponse(
            user_id=user_id,
            total_interviews=len(interviews),
            completed_interviews=len(completed_interviews),
            total_presentations=len(presentations),
            completed_presentations=len(completed_presentations),
            overall_average_score=round(sum(session_scores) / len(session_scores), 2) if session_scores else None,
            latest_interview_score=session_scores[-1] if session_scores else None,
            best_interview_score=max(session_scores) if session_scores else None,
            average_fluency_score=round(sum(fluency_scores) / len(fluency_scores), 2) if fluency_scores else None,
            subject_averages=subject_averages,
            interview_score_trend_bar=trend_bar,
            subject_performance_bar=subject_performance_bar,
            subject_distribution_pie=cls._build_pie_slices(subject_counts),
            performance_tier_pie=cls._build_pie_slices(band_counts),
            recent_sessions=list(reversed(recent_sessions[-5:])),
        )
