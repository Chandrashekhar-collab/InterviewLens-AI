import { GestureSessionSummary } from './gesture';
import { HeadOrientationSessionSummary } from './headOrientation';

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
}

export interface QuestionAnswer {
  questionId: string;
  questionText: string;
  answerText: string;
  timeSpentSeconds: number;
  inputMethod: 'manual' | 'speech';
  wordCount: number;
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
}

export interface PresentationConfig {
  title: string;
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
}
