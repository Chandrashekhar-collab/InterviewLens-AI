"""Pydantic v2 schemas for consolidated interview performance reports."""

from datetime import datetime
from typing import Dict, List, Optional
import uuid
from pydantic import BaseModel, Field

from app.schemas.audio import SpeechReportResponse
from app.schemas.evaluation import AnswerEvaluationResponse
from app.schemas.interview import InterviewResponse
from app.schemas.telemetry import (
    GestureObservationSummaryResponse,
    HeadOrientationSummaryResponse,
)


class AdaptiveQuestionHistoryItem(BaseModel):
    """Single step in the adaptive question sequence."""

    order_index: int
    question_id: uuid.UUID
    category: str
    difficulty: str
    score: Optional[float] = None


class HistoricalComparisonSummary(BaseModel):
    """Comparison against prior completed interviews owned by the same user."""

    prior_completed_interviews: int
    prior_average_score: Optional[float] = None
    score_delta: Optional[float] = None


class QuestionPerformanceItem(BaseModel):
    """Per-question breakdown combining prompt, answer, evaluation, and speech delivery."""

    interview_question_id: uuid.UUID
    order_index: int
    question_id: uuid.UUID
    category: str
    difficulty: str
    question_text: str
    is_answered: bool
    score: Optional[float] = None
    submitted_answer: Optional[str] = None
    answer_evaluation: Optional[AnswerEvaluationResponse] = None
    speech_analysis: Optional[SpeechReportResponse] = None


class ChartSeriesPoint(BaseModel):
    """Single data point for Bar / Trend charts."""

    label: str
    value: float
    category: Optional[str] = None
    difficulty: Optional[str] = None


class PieSlice(BaseModel):
    """Single slice for Pie / Donut charts."""

    label: str
    value: int
    percentage: float


class ReportChartData(BaseModel):
    """Chart-ready Bar and Pie datasets for a single interview performance report."""

    question_scores_bar: List[ChartSeriesPoint] = Field(default_factory=list)
    evaluation_dimensions_bar: List[ChartSeriesPoint] = Field(default_factory=list)
    category_distribution_pie: List[PieSlice] = Field(default_factory=list)
    score_band_pie: List[PieSlice] = Field(default_factory=list)
    speech_filler_pie: List[PieSlice] = Field(default_factory=list)


class ProgressSessionItem(BaseModel):
    """Recent completed interview summary on the candidate progress card."""

    interview_id: uuid.UUID
    title: str
    subject: Optional[str] = None
    interview_type: str
    difficulty_level: str
    overall_score: Optional[float] = None
    completed_at: Optional[datetime] = None


class CandidateProgressCardResponse(BaseModel):
    """Candidate progress card with aggregated KPIs and Bar/Pie chart datasets."""

    user_id: uuid.UUID
    total_interviews: int
    completed_interviews: int
    total_presentations: int
    completed_presentations: int
    overall_average_score: Optional[float] = None
    latest_interview_score: Optional[float] = None
    best_interview_score: Optional[float] = None
    average_fluency_score: Optional[float] = None
    subject_averages: Dict[str, float] = Field(default_factory=dict)
    interview_score_trend_bar: List[ChartSeriesPoint] = Field(default_factory=list)
    subject_performance_bar: List[ChartSeriesPoint] = Field(default_factory=list)
    subject_distribution_pie: List[PieSlice] = Field(default_factory=list)
    performance_tier_pie: List[PieSlice] = Field(default_factory=list)
    recent_sessions: List[ProgressSessionItem] = Field(default_factory=list)


class FeedbackStrengthEvidence(BaseModel):
    """Evidence-backed strength identified from a candidate's actual answer."""

    area: str
    order_index: int
    score: float
    matched_keywords: List[str] = Field(default_factory=list)
    evidence_excerpt: Optional[str] = None
    summary: str


class FeedbackWeaknessItem(BaseModel):
    """Weakness and missing-concept explanation grounded in an evaluated answer."""

    area: str
    order_index: int
    score: float
    missing_concepts: List[str] = Field(default_factory=list)
    reason: str


class PracticeQuestionSuggestion(BaseModel):
    """Recommended unattempted practice question from the curated question bank."""

    question_id: uuid.UUID
    subject: Optional[str] = None
    category: str
    difficulty: str
    question_text: str


class LearningRoadmapDay(BaseModel):
    """Single day entry in the 7-day personalized improvement roadmap."""

    day: int
    focus: str
    tasks: List[str] = Field(default_factory=list)


class CommunicationFeedbackSummary(BaseModel):
    """Clarity, structure, relevance, and telemetry-grounded delivery observations."""

    average_relevance_score: Optional[float] = None
    average_structure_score: Optional[float] = None
    average_clarity_completeness_score: Optional[float] = None
    suggestions: List[str] = Field(default_factory=list)
    telemetry_observations: List[str] = Field(default_factory=list)


class InterviewReadinessAssessment(BaseModel):
    """Readiness classification with reasoning and non-predictive disclaimer."""

    level: str  # Beginner | Developing | Intermediate | Advanced
    reasoning: str
    disclaimer: str


class SubjectProgressSummary(BaseModel):
    """Per-subject progress comparison between previous and current sessions."""

    subject: str
    previous_average_score: Optional[float] = None
    current_score: Optional[float] = None
    score_delta: Optional[float] = None
    completed_sessions: int


class ProgressTrackingSummary(BaseModel):
    """Comparison of current interview performance against prior completed interviews."""

    prior_completed_interviews: int
    previous_average_score: Optional[float] = None
    current_score: Optional[float] = None
    score_delta: Optional[float] = None
    trend: str = "insufficient_data"  # improving | declining | stable | insufficient_data
    improving_areas: List[str] = Field(default_factory=list)
    declining_areas: List[str] = Field(default_factory=list)
    subject_progress: List[SubjectProgressSummary] = Field(default_factory=list)


class PersonalizedFeedbackReport(BaseModel):
    """Detailed, evidence-backed personalized candidate feedback report."""

    interview_id: uuid.UUID
    overall_score: Optional[float] = None
    score_trend: str
    performance_summary: str
    subject_performance: Dict[str, float] = Field(default_factory=dict)
    strengths: List[FeedbackStrengthEvidence] = Field(default_factory=list)
    weaknesses: List[FeedbackWeaknessItem] = Field(default_factory=list)
    recurring_mistakes: List[str] = Field(default_factory=list)
    study_topics: List[str] = Field(default_factory=list)
    practice_questions: List[PracticeQuestionSuggestion] = Field(default_factory=list)
    learning_roadmap: List[LearningRoadmapDay] = Field(default_factory=list)
    communication_feedback: CommunicationFeedbackSummary
    interview_readiness: InterviewReadinessAssessment
    progress_tracking: ProgressTrackingSummary
    feedback_source: str = "deterministic-heuristic"


class InterviewPerformanceReportResponse(BaseModel):
    """Consolidated end-of-interview performance report for candidate & exhibition review."""

    interview: InterviewResponse
    overall_interview_score: Optional[float] = None
    average_fluency_score: Optional[float] = None
    session_duration_seconds: Optional[int] = None
    total_questions_asked: int
    total_questions_answered: int
    total_questions_evaluated: int
    question_reports: List[QuestionPerformanceItem] = Field(default_factory=list)
    adaptive_question_history: List[AdaptiveQuestionHistoryItem] = Field(default_factory=list)
    head_orientation: Optional[HeadOrientationSummaryResponse] = None
    gesture_observations: Optional[GestureObservationSummaryResponse] = None
    missing_metrics: List[str] = Field(default_factory=list)
    strengths: List[str] = Field(default_factory=list)
    weaknesses: List[str] = Field(default_factory=list)
    improvement_suggestions: List[str] = Field(default_factory=list)
    recommended_practice_topics: List[str] = Field(default_factory=list)
    historical_comparison: Optional[HistoricalComparisonSummary] = None
    chart_data: Optional[ReportChartData] = None
    personalized_feedback: Optional[PersonalizedFeedbackReport] = None
