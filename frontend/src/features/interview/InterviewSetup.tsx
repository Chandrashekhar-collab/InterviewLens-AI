import { useState } from 'react';
import { Play, Sparkles, Stethoscope, Video } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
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
import { InterviewCategory, InterviewConfig, InterviewDifficulty } from '../../types/session';

export interface InterviewSetupProps {
  onStart: (config: InterviewConfig) => void;
}

export function InterviewSetup({ onStart }: InterviewSetupProps) {
  const [candidateName, setCandidateName] = useState('Chandrashekhar M D');
  const [category, setCategory] = useState<InterviewCategory>('software_engineering');
  const [difficulty, setDifficulty] = useState<InterviewDifficulty>('mid');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [prepNotes, setPrepNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      candidateName: candidateName.trim() || 'Candidate',
      category,
      difficulty,
      questionCount,
      prepNotes: prepNotes.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-6 animate-fade-up">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-indigo-950/80 border border-indigo-800/60 flex items-center justify-center text-brand-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <CardTitle>Configure Mock Interview Session</CardTitle>
          </div>
          <CardDescription>
            Select your target professional domain, difficulty level, and session preferences. Questions are served locally from the built-in question bank; optional voice dictation uses your browser&apos;s Speech API when supported.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <Input
            label="Candidate Name"
            value={candidateName}
            onChange={(e) => setCandidateName(e.target.value)}
            placeholder="Enter your name"
            required
            helperText="Used for session summary reports."
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Interview Category"
              value={category}
              onChange={(e) => setCategory(e.target.value as InterviewCategory)}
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
              onChange={(e) => setDifficulty(e.target.value as InterviewDifficulty)}
              options={[
                { value: 'entry', label: 'Entry / Junior (1-2 yrs)' },
                { value: 'mid', label: 'Mid-Level (3-5 yrs)' },
                { value: 'senior', label: 'Senior / Staff (5+ yrs)' },
              ]}
              helperText="Determines prompt complexity."
            />
          </div>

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
          <div className="p-4 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-300 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-brand-400" />
                Hardware Readiness Notice:
              </span>
              <Link to="/diagnostics" className="text-brand-400 hover:text-brand-300 flex items-center gap-1 font-medium">
                <Stethoscope className="w-3.5 h-3.5" />
                Pre-Flight Check
              </Link>
            </div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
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
            className="w-full sm:w-auto"
            rightIcon={<Play className="w-4 h-4" />}
          >
            Start Interview Session
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
