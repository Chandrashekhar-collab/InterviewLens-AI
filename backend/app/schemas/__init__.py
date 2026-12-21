"""Pydantic schemas package."""

from app.schemas.audio import (
    AudioRecordingResponse,
    SpeechReportResponse,
    TranscriptResponse,
)
from app.schemas.auth import (
    LogoutRequest,
    RefreshTokenRequest,
    TokenResponse,
    UserLoginRequest,
    UserRegisterRequest,
    UserResponse,
)
from app.schemas.deck import (
    DeckDeleteResponse,
    DeckDetailResponse,
    DeckResponse,
    DeckSlideResponse,
)
from app.schemas.evaluation import (
    AnswerEvaluationResponse,
    AudioAnswerEvaluationRequest,
    InterviewEvaluationHistoryResponse,
    STARComponentResult,
    TextAnswerEvaluationRequest,
)
from app.schemas.interview import (
    ActiveQuestionDetailResponse,
    InterviewCreateRequest,
    InterviewQuestionResponse,
    InterviewResponse,
    NextQuestionRequest,
    QuestionResponse,
)
from app.schemas.presentation import (
    PresentationCompleteRequest,
    PresentationCreateRequest,
    PresentationReportResponse,
    PresentationResponse,
    PresentationSlidesResponse,
    SlideItem,
    SlideProgressRequest,
)
from app.schemas.report import (
    AdaptiveQuestionHistoryItem,
    CandidateProgressCardResponse,
    ChartSeriesPoint,
    CommunicationFeedbackSummary,
    FeedbackStrengthEvidence,
    FeedbackWeaknessItem,
    HistoricalComparisonSummary,
    InterviewPerformanceReportResponse,
    InterviewReadinessAssessment,
    LearningRoadmapDay,
    PersonalizedFeedbackReport,
    PieSlice,
    PracticeQuestionSuggestion,
    ProgressSessionItem,
    ProgressTrackingSummary,
    QuestionPerformanceItem,
    ReportChartData,
    SubjectProgressSummary,
)
from app.schemas.telemetry import (
    GestureObservationBatchRequest,
    GestureObservationSample,
    GestureObservationSummaryResponse,
    HeadOrientationBatchRequest,
    HeadOrientationSample,
    HeadOrientationSummaryResponse,
)

__all__ = [
    "UserRegisterRequest",
    "UserLoginRequest",
    "TokenResponse",
    "RefreshTokenRequest",
    "LogoutRequest",
    "UserResponse",
    "InterviewCreateRequest",
    "InterviewResponse",
    "QuestionResponse",
    "InterviewQuestionResponse",
    "ActiveQuestionDetailResponse",
    "NextQuestionRequest",
    "AudioRecordingResponse",
    "TranscriptResponse",
    "SpeechReportResponse",
    "TextAnswerEvaluationRequest",
    "AudioAnswerEvaluationRequest",
    "STARComponentResult",
    "AnswerEvaluationResponse",
    "InterviewEvaluationHistoryResponse",
    "QuestionPerformanceItem",
    "InterviewPerformanceReportResponse",
    "ChartSeriesPoint",
    "PieSlice",
    "ReportChartData",
    "ProgressSessionItem",
    "CandidateProgressCardResponse",
    "DeckSlideResponse",
    "DeckResponse",
    "DeckDetailResponse",
    "DeckDeleteResponse",
]
