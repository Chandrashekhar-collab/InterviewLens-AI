import { CheckCircle2, Clock, FileText, RotateCcw, Home, Cloud, Sparkles, BarChart3 } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
} from '../../components/common';
import { InterviewSessionSummary } from '../../types/session';
import { SpeechReportMetricsGrid } from '../reports/SpeechReportMetricsGrid';
import { GestureSummarySection, HeadOrientationSummarySection } from '../vision';

export interface InterviewCompletionProps {
  summary: InterviewSessionSummary;
  onRestart: () => void;
}

export function InterviewCompletion({ summary, onRestart }: InterviewCompletionProps) {
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}m ${s.toString().padStart(2, '0')}s`;
  };

  const resolvedAnswers = summary.answers.map((item) => {
    const backendQuestionReport = summary.backendReport?.question_reports.find(
      (q) => q.interview_question_id === item.questionId,
    );
    const speechReport = backendQuestionReport?.speech_analysis ?? item.speechReport;
    const trimmedText = item.answerText.trim();
    const hasCompletedAudioWordCount =
      trimmedText.length === 0 &&
      speechReport?.processing_status === 'completed' &&
      speechReport.word_count !== null &&
      speechReport.word_count !== undefined &&
      Number.isFinite(speechReport.word_count);

    const effectiveWordCount =
      trimmedText.length > 0
        ? item.wordCount
        : hasCompletedAudioWordCount
        ? (speechReport.word_count as number)
        : 0;
    const effectiveWordSource =
      trimmedText.length > 0
        ? 'typed'
        : hasCompletedAudioWordCount
        ? 'audio'
        : item.wordCountSource ?? 'none';

    const failedOrNullSpeechWordCount =
      trimmedText.length === 0 &&
      Boolean(speechReport) &&
      (speechReport?.processing_status === 'failed' ||
        speechReport?.word_count === null ||
        speechReport?.word_count === undefined);

    const isUnvisitedMock =
      !summary.liveMode && item.timeSpentSeconds === 0 && trimmedText.length === 0;

    return {
      item,
      speechReport,
      effectiveWordCount,
      effectiveWordSource,
      failedOrNullSpeechWordCount,
      isUnvisitedMock,
    };
  });

  const totalWords = resolvedAnswers.reduce((acc, row) => acc + row.effectiveWordCount, 0);
  const avgWords =
    resolvedAnswers.length > 0
      ? Math.round(totalWords / resolvedAnswers.length)
      : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-up">
      {/* Hero Banner */}
      <Card className="border-line shadow-card bg-canvas">
        <CardContent className="p-6 sm:p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-accent-tint border border-accent-border flex items-center justify-center text-accent mx-auto">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-accent-dark">
              Session Completed
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-ink mt-1">
              Interview Rehearsal Complete
            </h1>
            <p className="text-sm text-ink-secondary mt-1">
              Well done, <span className="text-ink font-semibold">{summary.candidateName}</span>! Your responses for all {summary.questionsTotal} questions have been captured.
            </p>
          </div>

          {/* Observable Metrics Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 max-w-2xl mx-auto">
            <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-1">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Total Duration</span>
              <span className="text-base font-bold text-ink tabular-nums flex items-center justify-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-accent" />
                {formatTime(summary.totalTimeSeconds)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-2">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Questions Answered</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {summary.questionsAnswered} / {summary.questionsTotal}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-3">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Total Words</span>
              <span className="text-base font-bold text-ink tabular-nums flex items-center justify-center gap-1 mt-0.5">
                <FileText className="w-3.5 h-3.5 text-accent" />
                {totalWords}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-surface-subtle border border-line text-center animate-fade-up stagger-4">
              <span className="text-[10px] text-ink-secondary uppercase font-medium block">Avg Words/Ans</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {avgWords}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Head Orientation Observations (Always rendered transparently) */}
      <HeadOrientationSummarySection summary={summary.headOrientationSummary} />

      {/* Optional Observable Gesture & Hand Visibility Summary */}
      {summary.gestureSummary && (
        <GestureSummarySection summary={summary.gestureSummary} />
      )}

      {/* Sync Warnings */}
      {summary.backendSyncWarnings && summary.backendSyncWarnings.length > 0 && (
        <Alert variant="warning" title="Live Synchronization Notice">
          <ul className="list-disc pl-4 space-y-1">
            {summary.backendSyncWarnings.map((warning, idx) => (
              <li key={idx}>{warning}</li>
            ))}
          </ul>
        </Alert>
      )}

      {/* Persisted Backend Interview Performance Report */}
      {summary.backendReport && (
        <Card className="border-line shadow-card">
          <CardHeader className="pb-3 border-b border-line flex flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-accent" aria-hidden="true" />
              <CardTitle className="text-sm text-ink">
                Persisted Backend Interview Assessment
              </CardTitle>
            </div>
            <Badge variant="success" size="sm">
              {summary.backendReport.interview.status}
            </Badge>
          </CardHeader>

          <CardContent className="p-5 space-y-4 text-xs text-ink">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Overall Answer Score</span>
                <span className="text-base font-bold text-ink tabular-nums">
                  {summary.backendReport.overall_interview_score !== null
                    ? `${summary.backendReport.overall_interview_score.toFixed(1)} / 100`
                    : 'Not evaluated'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Evaluated Questions</span>
                <span className="text-base font-bold text-ink tabular-nums">
                  {summary.backendReport.total_questions_evaluated} / {summary.backendReport.total_questions_asked}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Avg Speech Fluency</span>
                <span className="text-base font-bold text-ink tabular-nums">
                  {summary.backendReport.average_fluency_score !== null
                    ? `${summary.backendReport.average_fluency_score.toFixed(1)} / 100`
                    : 'Not assessed'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-surface-subtle border border-line">
                <span className="text-[11px] text-ink-secondary block">Prior History Comparison</span>
                <span className="text-sm font-semibold text-ink">
                  {summary.backendReport.historical_comparison
                    ? `${summary.backendReport.historical_comparison.prior_completed_interviews} prior session(s)`
                    : 'First completed session'}
                </span>
              </div>
            </div>

            {summary.backendReport.adaptive_question_history.length > 0 && (
              <div>
                <h4 className="font-semibold text-ink mb-1.5">Adaptive Progression</h4>
                <div className="flex flex-wrap gap-1.5">
                  {summary.backendReport.adaptive_question_history.map((step) => (
                    <Badge key={step.question_id} variant="neutral" size="sm">
                      Q{step.order_index}: {step.category} ({step.difficulty})
                      {step.score !== null ? ` — ${step.score.toFixed(0)}%` : ''}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {summary.backendReport.strengths.length > 0 && (
                <div>
                  <h4 className="font-semibold text-accent-dark mb-1">Strengths</h4>
                  <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                    {summary.backendReport.strengths.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
              {summary.backendReport.improvement_suggestions.length > 0 && (
                <div>
                  <h4 className="font-semibold text-[#B45309] mb-1">Improvement Suggestions</h4>
                  <ul className="list-disc pl-4 space-y-1 text-ink-secondary">
                    {summary.backendReport.improvement_suggestions.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {summary.backendReport.missing_metrics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-ink-secondary mr-1">Not measured on backend:</span>
                {summary.backendReport.missing_metrics.map((metric) => (
                  <Badge key={metric} variant="neutral" size="sm">
                    {metric}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Answer Transcript Review */}
      <section aria-labelledby="transcript-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
          <h2 id="transcript-heading" className="text-sm font-semibold text-ink">
            Response Transcript Review ({summary.answers.length} Items)
          </h2>
          <span className="text-xs text-ink-secondary">
            {summary.liveMode
              ? 'Synced with Backend Evaluation Engine'
              : 'Captured Locally (Volatile State)'}
          </span>
        </div>

        <div className="space-y-4">
          {resolvedAnswers.map(
            (
              {
                item,
                speechReport,
                effectiveWordCount,
                effectiveWordSource,
                failedOrNullSpeechWordCount,
                isUnvisitedMock,
              },
              idx,
            ) => {
              return (
                <Card key={item.questionId}>
                  <CardHeader className="py-3 px-5 bg-surface-subtle">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-semibold text-accent-dark">
                        Question {idx + 1} of {summary.questionsTotal}
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="neutral" size="sm">
                          {item.inputMethod === 'speech' ? 'Voice Transcribed' : 'Manual Text'}
                        </Badge>
                        <Badge variant="neutral" size="sm">
                          {isUnvisitedMock ? 'Unvisited' : formatTime(item.timeSpentSeconds)}
                        </Badge>
                        <Badge variant="default" size="sm">
                          {effectiveWordSource === 'audio'
                            ? `${effectiveWordCount} spoken words`
                            : failedOrNullSpeechWordCount
                            ? 'Word count unavailable'
                            : `${effectiveWordCount} words`}
                        </Badge>
                        {item.evaluation && (
                          <Badge
                            variant={
                              item.evaluation.overall_score >= 75
                                ? 'success'
                                : item.evaluation.overall_score >= 50
                                ? 'info'
                                : 'warning'
                            }
                            size="sm"
                          >
                            Score: {item.evaluation.overall_score.toFixed(1)}%
                          </Badge>
                        )}
                      </div>
                    </div>
                    <h3 className="text-sm font-medium text-ink mt-1">
                      {item.questionText}
                    </h3>
                  </CardHeader>
                  <CardContent className="p-5 space-y-3">
                    <p className="text-xs text-ink leading-relaxed whitespace-pre-wrap bg-surface-subtle p-4 rounded-lg border border-line">
                      {item.answerText.trim() || (
                        <span className="italic text-ink-secondary">
                          {speechReport?.transcription
                            ? 'Answered via recorded audio (see transcript below).'
                            : isUnvisitedMock
                            ? 'Question was not visited during this mock session.'
                            : 'No response provided.'}
                        </span>
                      )}
                    </p>

                  {item.evaluation && (
                    <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2 text-xs">
                      <div className="flex items-center gap-1.5 font-semibold text-ink">
                        <Sparkles className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                        <span>Evaluation Feedback ({item.evaluation.evaluation_method})</span>
                      </div>
                      {item.evaluation.summary && (
                        <p className="text-ink">{item.evaluation.summary}</p>
                      )}
                      {item.evaluation.matched_keywords.length > 0 && (
                        <p className="text-ink-secondary">
                          <span className="text-accent-dark font-medium">Matched concepts:</span>{' '}
                          {item.evaluation.matched_keywords.join(', ')}
                        </p>
                      )}
                      {item.evaluation.missing_concepts.length > 0 && (
                        <p className="text-ink-secondary">
                          <span className="text-[#B45309] font-medium">Missing concepts:</span>{' '}
                          {item.evaluation.missing_concepts.join(', ')}
                        </p>
                      )}
                      {item.evaluation.follow_up_question && (
                        <p className="text-ink-secondary">
                          <span className="text-ink font-semibold">Suggested follow-up:</span>{' '}
                          {item.evaluation.follow_up_question}
                        </p>
                      )}
                    </div>
                  )}

                  {speechReport && (
                    <div className="p-3.5 rounded-lg bg-surface-subtle border border-line">
                      <SpeechReportMetricsGrid
                        speech={speechReport}
                        showTranscript={!item.answerText.trim()}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-line">
        <Link to="/" className="w-full sm:w-auto">
          <Button variant="outline" size="md" className="w-full sm:w-auto" leftIcon={<Home className="w-4 h-4" />}>
            Return to Dashboard
          </Button>
        </Link>
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
          {summary.liveMode && summary.backendReport && (
            <Link
              to={`/reports?type=interview&id=${encodeURIComponent(summary.backendReport.interview.id)}`}
              className="w-full sm:w-auto"
            >
              <Button variant="secondary" size="md" className="w-full sm:w-auto" leftIcon={<BarChart3 className="w-4 h-4 text-accent" />}>
                View in Reports
              </Button>
            </Link>
          )}
          <Button
            variant="primary"
            size="md"
            onClick={onRestart}
            className="w-full sm:w-auto"
            leftIcon={<RotateCcw className="w-4 h-4" />}
          >
            Practice Another Interview
          </Button>
        </div>
      </div>
    </div>
  );
}
