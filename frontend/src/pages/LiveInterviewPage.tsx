import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, Badge, Button } from '../components/common';
import { InterviewSetup, InterviewStudio, InterviewCompletion } from '../features/interview';
import { InterviewConfig, InterviewQuestion, InterviewSessionSummary } from '../types/session';
import { getFilteredQuestions } from '../data/questionBank';

type InterviewStage = 'setup' | 'studio' | 'completion';

export function LiveInterviewPage() {
  const [stage, setStage] = useState<InterviewStage>('setup');
  const [config, setConfig] = useState<InterviewConfig | null>(null);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [summary, setSummary] = useState<InterviewSessionSummary | null>(null);

  const handleStart = (newConfig: InterviewConfig) => {
    const selectedQuestions = getFilteredQuestions(
      newConfig.category,
      newConfig.difficulty,
      newConfig.questionCount
    );
    setConfig(newConfig);
    setQuestions(selectedQuestions);
    setStage('studio');
  };

  const handleComplete = (sessionSummary: InterviewSessionSummary) => {
    setSummary(sessionSummary);
    setStage('completion');
  };

  const handleCancel = () => {
    setStage('setup');
    setConfig(null);
    setQuestions([]);
  };

  const handleRestart = () => {
    setSummary(null);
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
          <InterviewSetup onStart={handleStart} />
        </div>
      )}

      {stage === 'studio' && config && questions.length > 0 && (
        <InterviewStudio
          config={config}
          questions={questions}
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
