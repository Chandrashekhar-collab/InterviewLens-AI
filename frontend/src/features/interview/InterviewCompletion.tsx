import { CheckCircle2, Clock, FileText, RotateCcw, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Button,
  Card,
  CardHeader,
  CardContent,
  Badge,
} from '../../components/common';
import { InterviewSessionSummary } from '../../types/session';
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

  const totalWords = summary.answers.reduce((acc, a) => acc + a.wordCount, 0);
  const avgWords =
    summary.answers.length > 0
      ? Math.round(totalWords / summary.answers.length)
      : 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-up">
      {/* Hero Banner */}
      <Card className="border-emerald-800/60 bg-gradient-to-b from-slate-900 to-slate-950">
        <CardContent className="p-6 sm:p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-emerald-950/80 border border-emerald-800/60 flex items-center justify-center text-emerald-400 mx-auto shadow-lg shadow-emerald-950/50">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Session Completed
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-100 mt-1">
              Interview Rehearsal Complete
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Well done, <span className="text-slate-200 font-semibold">{summary.candidateName}</span>! Your responses for all {summary.questionsTotal} questions have been captured.
            </p>
          </div>

          {/* Observable Metrics Summary Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 max-w-2xl mx-auto">
            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-1">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Total Duration</span>
              <span className="text-base font-bold text-slate-100 tabular-nums flex items-center justify-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 text-brand-400" />
                {formatTime(summary.totalTimeSeconds)}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-2">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Questions Answered</span>
              <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 block">
                {summary.questionsAnswered} / {summary.questionsTotal}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-3">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Total Words</span>
              <span className="text-base font-bold text-slate-100 tabular-nums flex items-center justify-center gap-1 mt-0.5">
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                {totalWords}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 text-center animate-fade-up stagger-4">
              <span className="text-[10px] text-slate-400 uppercase font-medium block">Avg Words/Ans</span>
              <span className="text-base font-bold text-slate-100 tabular-nums mt-0.5 block">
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

      {/* Answer Transcript Review */}
      <section aria-labelledby="transcript-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/60">
          <h2 id="transcript-heading" className="text-sm font-semibold text-slate-200">
            Response Transcript Review ({summary.answers.length} Items)
          </h2>
          <span className="text-xs text-slate-400">Captured Locally (Volatile State)</span>
        </div>

        <div className="space-y-4">
          {summary.answers.map((item, idx) => (
            <Card key={item.questionId}>
              <CardHeader className="py-3 px-5 bg-slate-900/50">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-semibold text-brand-400">
                    Question {idx + 1} of {summary.questionsTotal}
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral" size="sm">
                      {item.inputMethod === 'speech' ? 'Voice Transcribed' : 'Manual Text'}
                    </Badge>
                    <Badge variant="neutral" size="sm">
                      {formatTime(item.timeSpentSeconds)}
                    </Badge>
                    <Badge variant="default" size="sm">
                      {item.wordCount} words
                    </Badge>
                  </div>
                </div>
                <h3 className="text-sm font-medium text-slate-100 mt-1">
                  {item.questionText}
                </h3>
              </CardHeader>
              <CardContent className="p-5">
                <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-950/60 p-4 rounded-lg border border-slate-800/80">
                  {item.answerText.trim() || <span className="italic text-slate-500">No response provided.</span>}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-800/60">
        <Link to="/" className="w-full sm:w-auto">
          <Button variant="outline" size="md" className="w-full sm:w-auto" leftIcon={<Home className="w-4 h-4" />}>
            Return to Dashboard
          </Button>
        </Link>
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
  );
}
