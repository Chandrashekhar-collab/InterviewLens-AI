import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  History,
  Minus,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Accordion,
  Alert,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/common';
import type {
  InterviewPerformanceReportResponse,
  QuestionPerformanceItem,
} from '../../types/api';
import { BackendTelemetrySummaryCard } from './BackendTelemetrySummaryCard';
import { SpeechReportMetricsGrid } from './SpeechReportMetricsGrid';
import {
  formatDateTime,
  formatDurationSeconds,
  formatScoreOutOf100,
  formatStatusLabel,
  getScoreToneVariant,
  getStatusBadgeVariant,
  ScoreBar,
  ScoreRing,
} from './ScoreBar';

export interface InterviewReportDetailProps {
  report: InterviewPerformanceReportResponse;
}

function computeEvaluatedDimensionAverages(items: QuestionPerformanceItem[]) {
  const evaluated = items
    .map((item) => item.answer_evaluation)
    .filter((ev): ev is NonNullable<typeof ev> => ev !== null);

  if (evaluated.length === 0) {
    return null;
  }

  const avg = (getter: (ev: (typeof evaluated)[number]) => number) =>
    evaluated.reduce((sum, ev) => sum + getter(ev), 0) / evaluated.length;

  return {
    count: evaluated.length,
    relevance: avg((ev) => ev.relevance_score),
    keywordCoverage: avg((ev) => ev.keyword_coverage_score),
    rubricCoverage: avg((ev) => ev.rubric_coverage_score),
    completeness: avg((ev) => ev.completeness_score),
    structure: avg((ev) => ev.structure_score),
  };
}

export function InterviewReportDetail({ report }: InterviewReportDetailProps) {
  const { interview, historical_comparison: history } = report;
  const dimensionAverages = computeEvaluatedDimensionAverages(report.question_reports);
  const isCompleted = interview.status === 'completed';

  const hasDelta =
    history !== null &&
    history.score_delta !== null &&
    Number.isFinite(history.score_delta);

  return (
    <div className="space-y-5 animate-fade-up">
      {/* Header Summary Card */}
      <Card className="border-line bg-canvas">
        <CardContent className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={getStatusBadgeVariant(interview.status)} size="sm" hasDot>
                  {formatStatusLabel(interview.status)}
                </Badge>
                <Badge variant="default" size="sm">
                  {interview.interview_type}
                </Badge>
                <Badge variant="neutral" size="sm">
                  {interview.difficulty_level} • {interview.experience_level}
                </Badge>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-ink break-words">
                {interview.title}
              </h2>
              <p className="text-xs text-ink-secondary">
                Target Role: <span className="text-ink font-medium">{interview.target_role}</span>
                {' · '}
                Created {formatDateTime(interview.created_at)}
                {interview.completed_at ? ` · Completed ${formatDateTime(interview.completed_at)}` : ''}
              </p>
            </div>

            <div className="shrink-0 p-3.5 rounded-xl bg-surface-subtle border border-line">
              <ScoreRing
                label="Overall Interview Score"
                value={report.overall_interview_score}
                emptyLabel="Not evaluated"
              />
            </div>
          </div>

          {!isCompleted && (
            <Alert variant="info" title={`Session Status: ${formatStatusLabel(interview.status)}`}>
              This interview is not marked completed. Metrics below reflect only answers and telemetry recorded so far; unrecorded values remain marked as not evaluated or not recorded.
            </Alert>
          )}

          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Questions Answered / Asked</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {report.total_questions_answered} / {report.total_questions_asked}
              </span>
              <span className="text-[11px] text-ink-secondary">
                Target total: {interview.total_questions}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Evaluated Questions</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {report.total_questions_evaluated} / {report.total_questions_asked}
              </span>
              <span className="text-[11px] text-ink-secondary">
                {report.total_questions_evaluated > 0 ? 'Rubric scored' : 'No evaluations yet'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Session Duration</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-accent shrink-0" aria-hidden="true" />
                <span>{formatDurationSeconds(report.session_duration_seconds, 'Not recorded')}</span>
              </span>
              <span className="text-[11px] text-ink-secondary">
                {report.session_duration_seconds !== null ? 'Start to completion' : 'Completion pending'}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-surface-subtle border border-line">
              <span className="text-[11px] text-ink-secondary block">Avg Speech Fluency</span>
              <span className="text-base font-bold text-ink tabular-nums mt-0.5 block">
                {report.average_fluency_score !== null
                  ? formatScoreOutOf100(report.average_fluency_score)
                  : 'Not assessed'}
              </span>
              <span className="text-[11px] text-ink-secondary">
                {report.average_fluency_score !== null
                  ? 'From audio speech analysis'
                  : 'No audio recording analyzed'}
              </span>
            </div>
          </div>

          {/* Historical Comparison */}
          <div className="p-3.5 rounded-xl bg-surface-subtle border border-line flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-canvas border border-line flex items-center justify-center text-accent shrink-0">
                <History className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <span className="font-semibold text-ink block">
                  Historical Comparison
                </span>
                {history ? (
                  <span className="text-ink-secondary">
                    Compared against {history.prior_completed_interviews} other completed interview
                    {history.prior_completed_interviews === 1 ? '' : 's'}
                    {history.prior_average_score !== null
                      ? ` (prior average: ${history.prior_average_score.toFixed(1)} / 100)`
                      : ' (prior sessions not scored)'}
                  </span>
                ) : (
                  <span className="text-ink-secondary">
                    No prior completed interviews available for historical comparison.
                  </span>
                )}
              </div>
            </div>

            {history ? (
              hasDelta ? (
                <Badge
                  variant={
                    (history.score_delta ?? 0) > 0
                      ? 'success'
                      : (history.score_delta ?? 0) < 0
                      ? 'warning'
                      : 'neutral'
                  }
                  size="sm"
                  className="tabular-nums"
                >
                  {(history.score_delta ?? 0) > 0 ? (
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (history.score_delta ?? 0) < 0 ? (
                    <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {(history.score_delta ?? 0) > 0 ? '+' : ''}
                  {history.score_delta?.toFixed(1)} pts vs prior avg
                </Badge>
              ) : (
                <Badge variant="neutral" size="sm">
                  Delta unavailable
                </Badge>
              )
            ) : (
              <Badge variant="neutral" size="sm">
                Baseline Session
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Evaluated Dimension Averages & Adaptive Question Progression */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader className="pb-3 border-b border-line">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-accent" aria-hidden="true" />
                <CardTitle className="text-sm">Evaluation Dimension Breakdown</CardTitle>
              </div>
              {dimensionAverages && (
                <Badge variant="info" size="sm">
                  Avg of {dimensionAverages.count} evaluated
                </Badge>
              )}
            </div>
            <CardDescription className="text-xs">
              Mean rubric subscores computed strictly across evaluated responses.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 space-y-3.5">
            {dimensionAverages ? (
              <>
                <ScoreBar label="Relevance" value={dimensionAverages.relevance} />
                <ScoreBar label="Keyword Coverage" value={dimensionAverages.keywordCoverage} />
                <ScoreBar label="Rubric Coverage" value={dimensionAverages.rubricCoverage} />
                <ScoreBar label="Completeness" value={dimensionAverages.completeness} />
                <ScoreBar label="Answer Structure" value={dimensionAverages.structure} />
              </>
            ) : (
              <p className="text-xs text-ink-secondary p-3.5 rounded-lg bg-surface-subtle border border-line">
                No answers have been evaluated yet. Dimension scores remain <span className="text-ink font-medium">Not evaluated</span> until at least one question is scored.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3 border-b border-line">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent" aria-hidden="true" />
                <CardTitle className="text-sm">Adaptive Question Progression</CardTitle>
              </div>
              <Badge variant="neutral" size="sm">
                {report.adaptive_question_history.length} step
                {report.adaptive_question_history.length === 1 ? '' : 's'}
              </Badge>
            </div>
            <CardDescription className="text-xs">
              Sequence of question difficulties and per-step evaluation scores.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-5 space-y-3">
            {report.adaptive_question_history.length > 0 ? (
              report.adaptive_question_history.map((step) => (
                <div
                  key={`${step.order_index}-${step.question_id}`}
                  className="p-3 rounded-lg bg-surface-subtle border border-line space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-semibold text-accent-dark">
                        Q{step.order_index}
                      </span>
                      <span className="text-ink font-medium">{step.category}</span>
                      <Badge variant="neutral" size="sm">
                        {step.difficulty}
                      </Badge>
                    </div>
                    <Badge variant={getScoreToneVariant(step.score)} size="sm" className="tabular-nums">
                      {step.score !== null ? `${step.score.toFixed(1)}%` : 'Not evaluated'}
                    </Badge>
                  </div>
                  <ScoreBar
                    label={`Step ${step.order_index} score`}
                    value={step.score}
                    emptyLabel="Not evaluated"
                  />
                </div>
              ))
            ) : (
              <p className="text-xs text-ink-secondary p-3.5 rounded-lg bg-surface-subtle border border-line">
                No questions have been assigned to this session yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Strengths, Weaknesses, Suggestions & Practice Topics */}
      <Card>
        <CardHeader className="pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" aria-hidden="true" />
            <CardTitle className="text-sm">Diagnostic Findings &amp; Practice Focus</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-2">
              <h4 className="font-semibold text-accent-dark flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Strengths</span>
              </h4>
              {report.strengths.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-ink leading-relaxed">
                  {report.strengths.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-secondary italic">No strengths recorded yet.</p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-2">
              <h4 className="font-semibold text-[#B91C1C] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Observed Gaps &amp; Weaknesses</span>
              </h4>
              {report.weaknesses.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-ink leading-relaxed">
                  {report.weaknesses.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-secondary italic">No weaknesses recorded.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-2">
              <h4 className="font-semibold text-[#B45309]">Improvement Suggestions</h4>
              {report.improvement_suggestions.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-ink leading-relaxed">
                  {report.improvement_suggestions.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-secondary italic">No improvement suggestions recorded.</p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-surface-subtle border border-line space-y-2">
              <h4 className="font-semibold text-ink flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Recommended Practice Topics</span>
              </h4>
              {report.recommended_practice_topics.length > 0 ? (
                <ul className="list-disc pl-4 space-y-1 text-ink leading-relaxed">
                  {report.recommended_practice_topics.map((topic, idx) => (
                    <li key={idx}>{topic}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-secondary italic">No practice topics recommended.</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Persisted CV Telemetry */}
      <BackendTelemetrySummaryCard
        headOrientation={report.head_orientation}
        gestureObservations={report.gesture_observations}
        missingMetrics={report.missing_metrics}
      />

      {/* Question-by-Question Breakdown */}
      <section aria-labelledby="question-breakdown-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-accent" aria-hidden="true" />
            <h3 id="question-breakdown-heading" className="text-sm font-semibold text-ink">
              Question-by-Question Evaluations ({report.question_reports.length})
            </h3>
          </div>
          <span className="text-xs text-ink-secondary">Expand any prompt for full rubric breakdown</span>
        </div>

        {report.question_reports.length > 0 ? (
          <div className="space-y-3">
            {report.question_reports.map((q, idx) => {
              const ev = q.answer_evaluation;
              return (
                <Accordion
                  key={q.interview_question_id}
                  defaultOpen={idx === 0}
                  title={`Question ${q.order_index}: ${q.question_text || 'Prompt unavailable'}`}
                  subtitle={`${q.category} • ${q.difficulty} difficulty`}
                  badge={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={q.is_answered ? 'info' : 'neutral'} size="sm">
                        {q.is_answered ? 'Answered' : 'Unanswered'}
                      </Badge>
                      <Badge variant={getScoreToneVariant(q.score)} size="sm" className="tabular-nums">
                        {q.score !== null ? `${q.score.toFixed(1)}%` : 'Not evaluated'}
                      </Badge>
                    </div>
                  }
                >
                  <div className="space-y-4 text-xs">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider text-ink-secondary font-medium block mb-1.5">
                        Submitted Answer
                      </span>
                      <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-ink leading-relaxed whitespace-pre-wrap">
                        {q.submitted_answer?.trim() ? (
                          q.submitted_answer
                        ) : (
                          <span className="italic text-ink-secondary">No response submitted.</span>
                        )}
                      </div>
                    </div>

                    {ev ? (
                      <div className="space-y-4 p-4 rounded-xl bg-surface-subtle border border-line">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-ink">
                            Rubric Evaluation ({ev.evaluation_method})
                          </span>
                          <span className="text-[11px] text-ink-secondary">
                            Source: {ev.answer_source} · Feedback: {ev.feedback_source}
                          </span>
                        </div>

                        {ev.summary && (
                          <p className="text-ink leading-relaxed">{ev.summary}</p>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <ScoreBar label="Relevance" value={ev.relevance_score} />
                          <ScoreBar label="Keywords" value={ev.keyword_coverage_score} />
                          <ScoreBar label="Rubric" value={ev.rubric_coverage_score} />
                          <ScoreBar label="Completeness" value={ev.completeness_score} />
                          <ScoreBar label="Structure" value={ev.structure_score} />
                          <ScoreBar label="Overall" value={ev.overall_score} />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          <div>
                            <span className="text-accent-dark font-medium block mb-1">
                              Matched Keywords
                            </span>
                            {ev.matched_keywords.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {ev.matched_keywords.map((kw) => (
                                  <Badge key={kw} variant="success" size="sm">
                                    {kw}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-ink-secondary italic">None matched</span>
                            )}
                          </div>

                          <div>
                            <span className="text-[#B45309] font-medium block mb-1">
                              Missing Concepts
                            </span>
                            {ev.missing_concepts.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {ev.missing_concepts.map((concept) => (
                                  <Badge key={concept} variant="warning" size="sm">
                                    {concept}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <span className="text-ink-secondary italic">None flagged</span>
                            )}
                          </div>
                        </div>

                        {ev.star_evaluation && ev.star_evaluation.applicable && (
                          <div className="p-3 rounded-lg bg-canvas border border-line space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-ink">STAR Structure Evaluation</span>
                              <Badge variant={getScoreToneVariant(ev.star_evaluation.score)} size="sm">
                                {ev.star_evaluation.score !== null
                                  ? `${ev.star_evaluation.score.toFixed(1)}%`
                                  : 'Not scored'}
                              </Badge>
                            </div>
                            {ev.star_evaluation.missing_components.length > 0 && (
                              <p className="text-ink-secondary">
                                Missing components:{' '}
                                <span className="text-[#B45309] font-medium">
                                  {ev.star_evaluation.missing_components.join(', ')}
                                </span>
                              </p>
                            )}
                          </div>
                        )}

                        {ev.better_answer_structure && (
                          <div>
                            <span className="font-semibold text-ink block mb-1">
                              Suggested Structure
                            </span>
                            <p className="text-ink-secondary leading-relaxed">
                              {ev.better_answer_structure}
                            </p>
                          </div>
                        )}

                        {ev.follow_up_question && (
                          <p className="text-ink">
                            <span className="text-accent-dark font-medium">Suggested Follow-up:</span>{' '}
                            {ev.follow_up_question}
                          </p>
                        )}

                        {ev.correctness_limitation_note && (
                          <p className="text-[11px] text-ink-secondary italic border-t border-line pt-2">
                            {ev.correctness_limitation_note}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="text-ink-secondary italic">
                        Evaluation has not been generated for this question.
                      </p>
                    )}

                    {q.speech_analysis && (
                      <div className="p-3.5 rounded-lg bg-canvas border border-line">
                        <SpeechReportMetricsGrid speech={q.speech_analysis} />
                      </div>
                    )}
                  </div>
                </Accordion>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-4 text-xs text-ink-secondary">
              No question records are attached to this interview yet.
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  );
}
