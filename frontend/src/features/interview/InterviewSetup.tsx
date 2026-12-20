import { useState } from 'react';
import { Cloud, Play, Sparkles, Stethoscope, Video } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
  Input,
  Select,
  Textarea,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import { apiConfig } from '../../services/api';
import type {
  InterviewDifficultyLevel,
  InterviewExperienceLevel,
  InterviewType,
} from '../../types/api';
import { InterviewCategory, InterviewConfig, InterviewDifficulty } from '../../types/session';

export interface InterviewSetupProps {
  onStart: (config: InterviewConfig) => void | Promise<void>;
  isStarting?: boolean;
  startError?: string | null;
}

const DEFAULT_ROLE_BY_CATEGORY: Record<InterviewCategory, string> = {
  software_engineering: 'software_engineer',
  data_analytics: 'data_analyst',
  hr_behavioral: 'general',
  problem_solving: 'software_engineer',
  product_management: 'product_manager',
};

const DEFAULT_TYPE_BY_CATEGORY: Record<InterviewCategory, InterviewType> = {
  software_engineering: 'technical',
  data_analytics: 'technical',
  hr_behavioral: 'behavioral',
  problem_solving: 'technical',
  product_management: 'mixed',
};

const DEFAULT_DIFFICULTY_LEVEL_BY_EXPERIENCE: Record<InterviewDifficulty, InterviewDifficultyLevel> = {
  entry: 'easy',
  mid: 'medium',
  senior: 'hard',
};

const DEFAULT_TITLE_BY_CATEGORY: Record<InterviewCategory, string> = {
  software_engineering: 'Software Engineering Mock Interview',
  data_analytics: 'Data Analytics & ML Mock Interview',
  hr_behavioral: 'HR & Behavioral Mock Interview',
  problem_solving: 'Problem Solving & Algorithms Interview',
  product_management: 'Product Management Mock Interview',
};

export function InterviewSetup({
  onStart,
  isStarting = false,
  startError = null,
}: InterviewSetupProps) {
  const { status: authStatus, isAuthenticated, user } = useAuth();
  const location = useLocation();
  const currentRouteTarget = `${location.pathname}${location.search}${location.hash}`;
  const [candidateName, setCandidateName] = useState('Chandrashekhar M D');
  const [category, setCategory] = useState<InterviewCategory>('software_engineering');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('mid');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [prepNotes, setPrepNotes] = useState('');

  const [liveMode, setLiveMode] = useState<boolean>(() => !apiConfig.useMock);
  const [sessionTitle, setSessionTitle] = useState(DEFAULT_TITLE_BY_CATEGORY.software_engineering);
  const [targetRole, setTargetRole] = useState(DEFAULT_ROLE_BY_CATEGORY.software_engineering);
  const [interviewType, setInterviewType] = useState<InterviewType>(DEFAULT_TYPE_BY_CATEGORY.software_engineering);
  const [difficultyLevel, setDifficultyLevel] = useState<InterviewDifficultyLevel>('medium');
  const [experienceLevel, setExperienceLevel] = useState<InterviewExperienceLevel>('mid');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleCategoryChange = (nextCategory: InterviewCategory) => {
    setCategory(nextCategory);
    setSessionTitle(DEFAULT_TITLE_BY_CATEGORY[nextCategory]);
    setTargetRole(DEFAULT_ROLE_BY_CATEGORY[nextCategory]);
    setInterviewType(DEFAULT_TYPE_BY_CATEGORY[nextCategory]);
  };

  const handleDifficultyChange = (nextDiff: InterviewDifficulty) => {
    setDifficulty(nextDiff);
    setDifficultyLevel(DEFAULT_DIFFICULTY_LEVEL_BY_EXPERIENCE[nextDiff]);
    setExperienceLevel(nextDiff);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedTitle = sessionTitle.trim();
    const trimmedRole = targetRole.trim();

    if (liveMode) {
      if (!isAuthenticated) {
        setValidationError('Sign in first to start a live adaptive backend interview session.');
        return;
      }
      if (trimmedTitle.length < 3 || trimmedTitle.length > 200) {
        setValidationError('Session title must be between 3 and 200 characters for live backend sync.');
        return;
      }
      if (trimmedRole.length < 2 || trimmedRole.length > 100) {
        setValidationError('Target role must be between 2 and 100 characters.');
        return;
      }
      if (questionCount < 1 || questionCount > 15) {
        setValidationError('Total questions must be between 1 and 15.');
        return;
      }
    }

    void onStart({
      candidateName: candidateName.trim() || user?.full_name || 'Candidate',
      category,
      difficulty,
      questionCount,
      prepNotes: prepNotes.trim() || undefined,
      liveMode,
      title: trimmedTitle || DEFAULT_TITLE_BY_CATEGORY[category],
      targetRole: trimmedRole || DEFAULT_ROLE_BY_CATEGORY[category],
      interviewType,
      difficultyLevel,
      experienceLevel,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-6 animate-fade-up">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
              <Sparkles className="w-4 h-4" />
            </div>
            <CardTitle>Configure Mock Interview Session</CardTitle>
          </div>
          <CardDescription>
            Select your target professional domain, difficulty level, and session preferences. Questions are served locally from the built-in question bank; optional voice dictation uses your browser&apos;s Speech API when supported.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Explicit Mock vs Live Backend Sync Selector */}
          <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  Session Synchronization Mode
                </span>
                <p className="text-[11px] text-ink-secondary leading-relaxed">
                  Local Mock runs offline from the built-in bank without login. Live Backend Sync uses sequential adaptive questions, text answer evaluation, and persisted reports.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 shrink-0 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={liveMode}
                  disabled={isStarting}
                  onChange={(e) => {
                    setLiveMode(e.target.checked);
                    setValidationError(null);
                  }}
                  className="h-4 w-4 rounded border-line-strong bg-canvas accent-[#16A34A] focus:ring-ink"
                />
                <Badge variant={liveMode ? 'success' : 'neutral'} size="sm" hasDot={liveMode}>
                  {liveMode ? 'Live Backend Sync' : 'Local Mock Mode'}
                </Badge>
              </label>
            </div>

            {liveMode && authStatus !== 'loading' && !isAuthenticated && (
              <Alert variant="warning" title="Sign in required for Live Backend Sync">
                Live adaptive interviews require an authenticated account.{' '}
                <Link
                  to="/login"
                  state={{ from: currentRouteTarget }}
                  className="text-ink underline underline-offset-4 hover:text-accent-dark font-semibold"
                >
                  Sign in here
                </Link>{' '}
                or uncheck Live Backend Sync to practice locally.
              </Alert>
            )}

            {liveMode && isAuthenticated && user && (
              <p className="text-[11px] text-accent-dark font-medium">
                Signed in as <span className="font-semibold">{user.full_name}</span>. Questions adapt sequentially after each evaluated response.
              </p>
            )}
          </div>

          {(validationError || startError) && (
            <Alert variant="error" title="Unable to start interview">
              {validationError || startError}
            </Alert>
          )}

          <Input
            label="Candidate Name"
            value={candidateName}
            onChange={(e) => setCandidateName(e.target.value)}
            placeholder="Enter your name"
            disabled={isStarting}
            required
            helperText="Used for session summary reports."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Interview Category"
              value={category}
              disabled={isStarting}
              onChange={(e) => handleCategoryChange(e.target.value as InterviewCategory)}
              options={[
                { value: 'software_engineering', label: 'Software Engineering' },
                { value: 'data_analytics', label: 'Data Analytics & ML' },
                { value: 'hr_behavioral', label: 'HR & Behavioral (STAR)' },
                { value: 'problem_solving', label: 'Problem Solving & Algorithms' },
                { value: 'product_management', label: 'Product Management' },
              ]}
              helperText="Focus area for question selection."
            />

            <Select
              label="Experience Level"
              value={difficulty}
              disabled={isStarting}
              onChange={(e) => handleDifficultyChange(e.target.value as InterviewDifficulty)}
              options={[
                { value: 'entry', label: 'Entry / Junior (1-2 yrs)' },
                { value: 'mid', label: 'Mid-Level (3-5 yrs)' },
                { value: 'senior', label: 'Senior / Staff (5+ yrs)' },
              ]}
              helperText="Determines prompt complexity."
            />
          </div>

          {liveMode && (
            <div className="p-4 rounded-lg bg-surface-subtle border border-line space-y-4">
              <span className="text-xs font-semibold text-ink block">
                Backend Adaptive Interview Parameters
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Session Title"
                  value={sessionTitle}
                  onChange={(e) => setSessionTitle(e.target.value)}
                  disabled={isStarting}
                  required
                  helperText="3 to 200 characters"
                />
                <Input
                  label="Target Role"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  disabled={isStarting}
                  required
                  helperText="e.g., software_engineer, data_analyst, product_manager"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Select
                  label="Interview Type"
                  value={interviewType}
                  disabled={isStarting}
                  onChange={(e) => setInterviewType(e.target.value as InterviewType)}
                  options={[
                    { value: 'mixed', label: 'Mixed (Adaptive)' },
                    { value: 'technical', label: 'Technical' },
                    { value: 'behavioral', label: 'Behavioral' },
                    { value: 'hr', label: 'HR' },
                    { value: 'communication', label: 'Communication' },
                    { value: 'presentation', label: 'Presentation' },
                  ]}
                />
                <Select
                  label="Base Difficulty"
                  value={difficultyLevel}
                  disabled={isStarting}
                  onChange={(e) => setDifficultyLevel(e.target.value as InterviewDifficultyLevel)}
                  options={[
                    { value: 'easy', label: 'Easy' },
                    { value: 'medium', label: 'Medium' },
                    { value: 'hard', label: 'Hard' },
                  ]}
                />
                <Select
                  label="Seniority Level"
                  value={experienceLevel}
                  disabled={isStarting}
                  onChange={(e) => setExperienceLevel(e.target.value as InterviewExperienceLevel)}
                  options={[
                    { value: 'entry', label: 'Entry' },
                    { value: 'mid', label: 'Mid' },
                    { value: 'senior', label: 'Senior' },
                    { value: 'lead', label: 'Lead' },
                  ]}
                />
              </div>
            </div>
          )}

          <Select
            label="Session Question Count"
            value={questionCount.toString()}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            options={[
              { value: '3', label: '3 Questions (Quick Practice — ~6-8 mins)' },
              { value: '5', label: '5 Questions (Standard Mock — ~12-15 mins)' },
              { value: '8', label: '8 Questions (Comprehensive — ~20-25 mins)' },
            ]}
            helperText="Number of questions in this assessment run."
          />

          <Textarea
            label="Optional Target Job Description or Notes"
            value={prepNotes}
            onChange={(e) => setPrepNotes(e.target.value)}
            rows={3}
            placeholder="e.g., Applying for Full Stack Engineer role focusing on React, Node.js, and distributed systems."
            helperText="Context used during session review."
          />

          {/* Hardware Readiness Quick Notice */}
          <div className="p-4 rounded-lg bg-surface-subtle border border-line text-xs text-ink-secondary space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-ink flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-accent" />
                Hardware Readiness Notice:
              </span>
              <Link to="/diagnostics" className="text-accent-dark hover:text-accent-darker flex items-center gap-1 font-semibold">
                <Stethoscope className="w-3.5 h-3.5" />
                Pre-Flight Check
              </Link>
            </div>
            <p className="text-ink-secondary text-[11px] leading-relaxed">
              Camera preview and microphone level meters are available inside the studio as user opt-in tools. If hardware is unavailable, manual keyboard text entry is fully supported.
            </p>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4">
          <Link to="/" className="w-full sm:w-auto">
            <Button variant="ghost" size="md" className="w-full sm:w-auto">
              Cancel
            </Button>
          </Link>
          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isStarting}
            disabled={isStarting || (liveMode && !isAuthenticated)}
            className="w-full sm:w-auto"
            rightIcon={<Play className="w-4 h-4" />}
          >
            {isStarting ? 'Creating Interview…' : 'Start Interview Session'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
