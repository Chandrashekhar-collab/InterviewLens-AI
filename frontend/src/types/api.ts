/**
 * Shared API DTOs and error contracts aligned with the InterviewLens AI backend.
 * Matches direct Pydantic response models and FastAPI/AppException error payloads.
 */

export type SessionUuid = string;

export type InterviewStatus = 'draft' | 'in_progress' | 'completed' | 'abandoned';

export type PresentationStatus = 'draft' | 'in_progress' | 'completed';

export interface BackendHealthResponse {
  status: 'healthy' | 'degraded' | (string & {});
  app_name: string;
  version: string;
  environment: string;
  database: string;
}

export interface ApiErrorDetailPayload {
  code: string;
  message: string;
  details?: unknown;
}

export interface AppExceptionResponse {
  success: false;
  data: null;
  error: ApiErrorDetailPayload;
}

export interface FastAPIValidationErrorItem {
  loc: Array<string | number>;
  msg: string;
  type: string;
}

export interface FastAPIErrorResponse {
  detail: FastAPIValidationErrorItem[] | string;
}

export type ApiErrorKind =
  | 'app_exception'
  | 'validation_error'
  | 'http_error'
  | 'network_error'
  | 'timeout_error'
  | 'parse_error';

export interface NormalizedApiError {
  kind: ApiErrorKind;
  status: number | null;
  code: string;
  message: string;
  details?: unknown;
}

/** Authentication request and response shapes aligned with FastAPI `/api/v1/auth/*`. */
export interface UserRegisterRequest {
  email: string;
  password: string;
  full_name: string;
}

export interface UserLoginRequest {
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface LogoutRequest {
  refresh_token: string;
}

export interface LogoutResponse {
  message: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface UserProfileResponse {
  id: SessionUuid;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

/** Shared list query parameters. */
export interface PaginationParams {
  skip?: number;
  limit?: number;
}

/** Interview domain contracts aligned with `app/schemas/interview.py`. */
export type InterviewType =
  | 'technical'
  | 'behavioral'
  | 'hr'
  | 'communication'
  | 'presentation'
  | 'mixed';

export type InterviewDifficultyLevel = 'easy' | 'medium' | 'hard';

export type InterviewExperienceLevel = 'entry' | 'mid' | 'senior' | 'lead';

export interface InterviewCreateRequest {
  title: string;
  target_role?: string;
  interview_type?: InterviewType;
  difficulty_level?: InterviewDifficultyLevel;
  experience_level?: InterviewExperienceLevel;
  total_questions?: number;
}

export interface QuestionResponse {
  id: SessionUuid;
  category: string;
  difficulty: string;
  target_roles: string[];
  question_text: string;
  expected_duration_seconds: number;
}

export interface InterviewQuestionResponse {
  id: SessionUuid;
  interview_id: SessionUuid;
  question_id: SessionUuid;
  order_index: number;
  is_answered: boolean;
  score: number | null;
  question: QuestionResponse;
}

export interface ActiveQuestionDetailResponse {
  interview_question_id: SessionUuid | null;
  order_index: number;
  total_questions: number;
  is_last_question: boolean;
  question: QuestionResponse;
}

export interface NextQuestionRequest {
  previous_answer_score?: number | null;
}

export interface NextQuestionCompletedResponse {
  completed: boolean;
  message: string;
}

export type NextQuestionResponse =
  | ActiveQuestionDetailResponse
  | NextQuestionCompletedResponse;

export interface InterviewResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  title: string;
  target_role: string;
  interview_type: string;
  difficulty_level: string;
  experience_level: string;
  total_questions: number;
  status: InterviewStatus | (string & {});
  current_question_index: number;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  questions_answered_count: number;
}

/** Answer evaluation contracts aligned with `app/schemas/evaluation.py`. */
export interface TextAnswerEvaluationRequest {
  interview_id: SessionUuid;
  interview_question_id: SessionUuid;
  answer_text: string;
  re_evaluate?: boolean;
}

export interface AudioAnswerEvaluationRequest {
  interview_question_id?: SessionUuid | null;
  re_evaluate?: boolean;
}

export interface STARComponentResult {
  applicable: boolean;
  score: number | null;
  components: Record<string, boolean> | null;
  missing_components: string[];
}

export interface AnswerEvaluationResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  interview_id: SessionUuid;
  interview_question_id: SessionUuid;
  audio_recording_id: SessionUuid | null;
  answer_source: string;
  submitted_answer_text: string | null;
  relevance_score: number;
  keyword_coverage_score: number;
  rubric_coverage_score: number;
  completeness_score: number;
  structure_score: number;
  overall_score: number;
  dimension_weights: Record<string, number>;
  matched_keywords: string[];
  missing_concepts: string[];
  strengths: string[];
  weaknesses: string[];
  improvement_suggestions: string[];
  better_answer_structure: string | null;
  practical_examples: string[];
  practice_recommendations: string[];
  improved_answer_outline: string[];
  follow_up_question: string | null;
  feedback_source: string;
  correctness_limitation_note: string | null;
  star_evaluation: STARComponentResult | null;
  summary: string | null;
  evaluation_method: string;
  created_at: string;
  updated_at: string;
}

export interface InterviewEvaluationHistoryResponse {
  interview_id: SessionUuid;
  total_evaluated: number;
  average_score: number | null;
  evaluations: AnswerEvaluationResponse[];
}

/** Audio & speech analysis contracts aligned with `app/schemas/audio.py`. */
export interface AudioRecordingUploadInput {
  interview_id: SessionUuid;
  interview_question_id?: SessionUuid | null;
  file: Blob;
  filename?: string;
}

export interface AudioRecordingResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  interview_id: SessionUuid;
  interview_question_id: SessionUuid | null;
  original_filename: string;
  stored_filename: string;
  audio_format: string;
  file_size_bytes: number;
  duration_seconds: number | null;
  processing_status: string;
  error_message: string | null;
  created_at: string;
  has_analysis: boolean;
}

export interface TranscriptSegment {
  start?: number;
  end?: number;
  text?: string;
  [key: string]: unknown;
}

export interface TranscriptResponse {
  recording_id: SessionUuid;
  transcription: string | null;
  detected_language: string | null;
  transcription_status: string;
  transcription_duration_seconds: number | null;
  word_count: number | null;
  segments: TranscriptSegment[];
}

export interface SpeechReportResponse {
  recording_id: SessionUuid;
  transcription: string | null;
  detected_language: string | null;
  word_count: number | null;
  speaking_duration_seconds: number | null;
  words_per_minute: number | null;
  total_filler_words: number | null;
  filler_words_breakdown: Record<string, number>;
  filler_words_per_minute: number | null;
  pause_count: number | null;
  total_silence_seconds: number | null;
  average_pause_seconds: number | null;
  long_pause_count: number | null;
  average_pitch_hz: number | null;
  min_pitch_hz: number | null;
  max_pitch_hz: number | null;
  pitch_variation_hz: number | null;
  pitch_status: string;
  fluency_score: number | null;
  processing_status: string;
  error_message: string | null;
}

/** Telemetry contracts aligned with `app/schemas/telemetry.py`. */
export interface HeadOrientationSample {
  timestamp_ms: number;
  face_detected: boolean;
  yaw_deg?: number | null;
  pitch_deg?: number | null;
  roll_deg?: number | null;
  confidence?: number | null;
}

export interface HeadOrientationBatchRequest {
  source?: string;
  samples: HeadOrientationSample[];
}

export interface HeadOrientationSummaryResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  interview_id: SessionUuid | null;
  presentation_id: SessionUuid | null;
  source: string;
  total_samples: number;
  valid_samples: number;
  measurement_coverage: number;
  avg_yaw_deg: number | null;
  avg_pitch_deg: number | null;
  avg_roll_deg: number | null;
  facing_camera_ratio: number | null;
  direction_changes: number;
  tracking_interruptions: number;
  avg_confidence: number | null;
  recorded_start_ms: number | null;
  recorded_end_ms: number | null;
  limitation_note: string;
  created_at: string;
}

export interface GestureObservationSample {
  timestamp_ms: number;
  visible_hands_count: number;
  recognized_gesture?: string | null;
  confidence?: number | null;
  movement_detected?: boolean;
}

export interface GestureObservationBatchRequest {
  source?: string;
  samples: GestureObservationSample[];
}

export interface GestureObservationSummaryResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  interview_id: SessionUuid | null;
  presentation_id: SessionUuid | null;
  source: string;
  total_samples: number;
  valid_samples: number;
  tracking_coverage: number;
  avg_visible_hands: number | null;
  hand_visibility_ratio: number;
  recognized_gestures_breakdown: Record<string, number>;
  total_gesture_events: number;
  movement_observations_count: number;
  tracking_interruptions: number;
  avg_confidence: number | null;
  recorded_start_ms: number | null;
  recorded_end_ms: number | null;
  limitation_note: string;
  created_at: string;
}

/** Presentation contracts aligned with `app/schemas/presentation.py`. */
export interface PresentationCreateRequest {
  title: string;
  topic: string;
  target_audience?: string;
  target_duration_seconds?: number;
  slide_outline: string[];
  /** Optional Phase 2 proposed link to an uploaded PPTX/PDF deck (`[STATUS: PROPOSED]`). */
  deck_id?: SessionUuid;
}

export interface SlideProgressRequest {
  slide_index: number;
}

export interface SlideItem {
  index: number;
  title: string;
  is_covered: boolean;
  is_current: boolean;
}

export interface PresentationSlidesResponse {
  presentation_id: SessionUuid;
  total_slides: number;
  current_slide_index: number;
  covered_slides: number[];
  slides: SlideItem[];
}

export interface PresentationCompleteRequest {
  audio_recording_id?: SessionUuid | null;
}

export type PresentationSourceType = 'manual_outline' | 'uploaded_deck';

export interface PresentationResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  title: string;
  topic: string;
  target_audience: string;
  target_duration_seconds: number;
  slide_outline: string[];
  covered_slides: number[];
  current_slide_index: number;
  status: PresentationStatus | (string & {});
  started_at: string | null;
  completed_at: string | null;
  actual_duration_seconds: number | null;
  audio_recording_id: SessionUuid | null;
  deck_id?: SessionUuid | null;
  presentation_source?: PresentationSourceType | (string & {});
  created_at: string;
}

/** Phase 2 proposed contracts for personal PPTX/PDF presentation decks (`docs/api-contract.md` §5). */
export type DeckFileFormat = 'pptx' | 'pdf';

export type DeckRenderMode = 'rendered_images' | 'structured_cards';

export type DeckProcessingStatus = 'pending' | 'processing' | 'ready' | 'failed';

export interface PptSlideItem {
  slide_index: number;
  title: string;
  extracted_text: string;
  speaker_notes: string | null;
  has_rendered_image: boolean;
  has_thumbnail: boolean;
  image_width?: number | null;
  image_height?: number | null;
  /** Frontend-only mock preview artwork URI; absent for backend-served Blob images. */
  local_preview_url?: string;
}

export interface PptDeckResponse {
  id: SessionUuid;
  user_id: SessionUuid;
  title: string;
  original_filename: string;
  file_format: DeckFileFormat | (string & {});
  file_size_bytes: number;
  slide_count: number;
  render_mode: DeckRenderMode | (string & {});
  processing_status: DeckProcessingStatus | (string & {});
  error_message: string | null;
  created_at: string;
  updated_at?: string;
}

export interface PptDeckDetailResponse extends PptDeckResponse {
  slides: PptSlideItem[];
}

export interface DeckDeleteResponse {
  deleted: boolean;
  deck_id: SessionUuid;
}

export interface PresentationReportResponse {
  presentation: PresentationResponse;
  slide_coverage_ratio: number;
  slides_covered_count: number;
  total_slides_count: number;
  pacing_status: string | null;
  speech_analysis: SpeechReportResponse | null;
  head_orientation: HeadOrientationSummaryResponse | null;
  gesture_observations: GestureObservationSummaryResponse | null;
  missing_metrics: string[];
  strengths: string[];
  improvement_suggestions: string[];
}

/** Consolidated report contracts aligned with `app/schemas/report.py`. */
export interface AdaptiveQuestionHistoryItem {
  order_index: number;
  question_id: SessionUuid;
  category: string;
  difficulty: string;
  score: number | null;
}

export interface HistoricalComparisonSummary {
  prior_completed_interviews: number;
  prior_average_score: number | null;
  score_delta: number | null;
}

export interface QuestionPerformanceItem {
  interview_question_id: SessionUuid;
  order_index: number;
  question_id: SessionUuid;
  category: string;
  difficulty: string;
  question_text: string;
  is_answered: boolean;
  score: number | null;
  submitted_answer: string | null;
  answer_evaluation: AnswerEvaluationResponse | null;
  speech_analysis: SpeechReportResponse | null;
}

export interface InterviewPerformanceReportResponse {
  interview: InterviewResponse;
  overall_interview_score: number | null;
  average_fluency_score: number | null;
  session_duration_seconds: number | null;
  total_questions_asked: number;
  total_questions_answered: number;
  total_questions_evaluated: number;
  question_reports: QuestionPerformanceItem[];
  adaptive_question_history: AdaptiveQuestionHistoryItem[];
  head_orientation: HeadOrientationSummaryResponse | null;
  gesture_observations: GestureObservationSummaryResponse | null;
  missing_metrics: string[];
  strengths: string[];
  weaknesses: string[];
  improvement_suggestions: string[];
  recommended_practice_topics: string[];
  historical_comparison: HistoricalComparisonSummary | null;
}
