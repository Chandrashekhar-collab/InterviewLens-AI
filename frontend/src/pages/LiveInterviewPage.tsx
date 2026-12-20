import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, Badge, Button } from '../components/common';
import { InterviewSetup, InterviewStudio, InterviewCompletion } from '../features/interview';
import {
  createInterview,
  startInterview,
  toNormalizedApiError,
} from '../services/api';
import type { ActiveQuestionDetailResponse, SessionUuid } from '../types/api';
import { InterviewConfig, InterviewQuestion, InterviewSessionSummary } from '../types/session';
import { getFilteredQuestions } from '../data/questionBank';

type InterviewStage = 'setup' | 'studio' | 'completion';

function mapBackendQuestionToLocal(detail: ActiveQuestionDetailResponse): InterviewQuestion {
  const mappedCategory: InterviewQuestion['category'] =
    detail.question.category === 'behavioral' || detail.question.category === 'hr'
      ? 'hr_behavioral'
      : 'software_engineering';
  const mappedDifficulty: InterviewQuestion['difficulty'] =
    detail.question.difficulty === 'easy'
      ? 'entry'
      : detail.question.difficulty === 'hard'
      ? 'senior'
      : 'mid';

  return {
    id: detail.interview_question_id || detail.question.id,
    category: mappedCategory,
    difficulty: mappedDifficulty,
    question: detail.question.question_text,
    hint: '',
    suggestedDurationSeconds: detail.question.expected_duration_seconds,
  };
}

export function LiveInterviewPage() {
  const [stage, setStage] = useState<InterviewStage>('setup');
  const [config, setConfig] = useState<InterviewConfig | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [summary, setSummary] = useState<InterviewSessionSummary | null>(null);
  const [liveInterviewId, setLiveInterviewId] = useState<SessionUuid | null>(null);
  const [initialLiveQuestion, setInitialLiveQuestion] =
    useState<ActiveQuestionDetailResponse | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const handleStart = async (newConfig: InterviewConfig) => {
    setStartError(null);

    if (!newConfig.liveMode) {
      const selectedQuestions = getFilteredQuestions(
        newConfig.category,
        newConfig.difficulty,
        newConfig.questionCount
      );
      setLiveInterviewId(null);
      setInitialLiveQuestion(null);
      setConfig(newConfig);
      setQuestions(selectedQuestions);
      setStage('studio');
      return;
    }

    setIsStarting(true);
    try {
      const created = await createInterview({
        title: newConfig.title || 'Mock Interview Session',
        target_role: newConfig.targetRole || 'software_engineer',
        interview_type: newConfig.interviewType || 'mixed',
        difficulty_level: newConfig.difficultyLevel || 'medium',
        experience_level: newConfig.experienceLevel || 'mid',
        total_questions: newConfig.questionCount,
      });

      const firstQuestion = await startInterview(created.id);

      setLiveInterviewId(created.id);
      setInitialLiveQuestion(firstQuestion);
      setConfig(newConfig);
      setQuestions([mapBackendQuestionToLocal(firstQuestion)]);
      setStage('studio');
    } catch (error) {
      const normalized = toNormalizedApiError(error);
      setStartError(normalized.message);
      setLiveInterviewId(null);
      setInitialLiveQuestion(null);
    } finally {
      setIsStarting(false);
    }
  };

  const handleComplete = (sessionSummary: InterviewSessionSummary) => {
    setSummary(sessionSummary);
    setLiveInterviewId(null);
    setInitialLiveQuestion(null);
    setStage('completion');
  };

  const handleCancel = () => {
    setStage('setup');
    setConfig(null);
    setQuestions([]);
    setLiveInterviewId(null);
    setInitialLiveQuestion(null);
    setStartError(null);
  };

  const handleRestart = () => {
    setSummary(null);
    setLiveInterviewId(null);
    setInitialLiveQuestion(null);
    setStartError(null);
    setStage('setup');
  };

  return (
    <div className="space-y-6">
      {stage === 'setup' && (
        <div className="animate-fade-up">
          <PageHeader
            title="Technical &amp; Behavioral Interview Studio"
            subtitle="Practice realistic interview questions with optional local camera self-view and speech dictation"
            badge={
              <Badge variant="default" size="sm" hasDot>
                Local Question Bank
              </Badge>
            }
            actions={
              <Link to="/">
                <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                  Back to Dashboard
                </Button>
              </Link>
            }
          />
          <InterviewSetup
            onStart={handleStart}
            isStarting={isStarting}
            startError={startError}
          />
        </div>
      )}

      {stage === 'studio' && config && questions.length > 0 && (
        <InterviewStudio
          config={config}
          questions={questions}
          interviewId={liveInterviewId ?? undefined}
          initialLiveQuestion={initialLiveQuestion ?? undefined}
          isLiveMode={Boolean(config.liveMode && liveInterviewId && initialLiveQuestion)}
          onComplete={handleComplete}
          onCancel={handleCancel}
        />
      )}

      {stage === 'completion' && summary && (
        <InterviewCompletion
          summary={summary}
          onRestart={handleRestart}
        />
      )}
    </div>
  );
}
