import { GestureSessionSummary } from './gesture';
import { HeadOrientationSessionSummary } from './headOrientation';
import type {
  AnswerEvaluationResponse,
  InterviewDifficultyLevel,
  InterviewExperienceLevel,
  InterviewPerformanceReportResponse,
  InterviewType,
  PresentationReportResponse,
  SessionUuid,
  SpeechReportResponse,
} from './api';

export type InterviewCategory =
  | 'software_engineering'
  | 'data_analytics'
  | 'hr_behavioral'
  | 'product_management'
  | 'problem_solving';

export type InterviewDifficulty = 'entry' | 'mid' | 'senior';

export interface InterviewQuestion {
  id: string;
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  question: string;
  hint: string;
  suggestedDurationSeconds: number;
}

export interface InterviewConfig {
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  questionCount: number;
  candidateName: string;
  prepNotes?: string;
  title?: string;
  targetRole?: string;
  interviewType?: InterviewType;
  difficultyLevel?: InterviewDifficultyLevel;
  experienceLevel?: InterviewExperienceLevel;
  liveMode?: boolean;
}

export interface QuestionAnswer {
  questionId: string;
  questionText: string;
  answerText: string;
  timeSpentSeconds: number;
  inputMethod: 'manual' | 'speech';
  wordCount: number;
  wordCountSource?: 'typed' | 'audio' | 'none';
  evaluation?: AnswerEvaluationResponse;
  speechReport?: SpeechReportResponse;
  category?: string;
  difficulty?: string;
}

export interface InterviewSessionSummary {
  candidateName: string;
  category: InterviewCategory;
  difficulty: InterviewDifficulty;
  totalTimeSeconds: number;
  questionsTotal: number;
  questionsAnswered: number;
  answers: QuestionAnswer[];
  gestureSummary?: GestureSessionSummary;
  headOrientationSummary?: HeadOrientationSessionSummary;
  completedAt: string;
  liveMode?: boolean;
  interviewId?: SessionUuid;
  backendReport?: InterviewPerformanceReportResponse;
  backendSyncWarnings?: string[];
}

export interface PresentationConfig {
  title: string;
  topic?: string;
  targetAudience?: string;
  liveMode?: boolean;
  targetDurationMinutes: number;
  slides: {
    slideNumber: number;
    title: string;
    notes: string;
  }[];
}

export interface PresentationSessionSummary {
  title: string;
  targetDurationSeconds: number;
  actualDurationSeconds: number;
  varianceSeconds: number;
  completedSlides: number;
  totalSlides: number;
  gestureSummary?: GestureSessionSummary;
  headOrientationSummary?: HeadOrientationSessionSummary;
  completedAt: string;
  liveMode?: boolean;
  presentationId?: SessionUuid;
  backendReport?: PresentationReportResponse;
  backendSyncWarnings?: string[];
}
