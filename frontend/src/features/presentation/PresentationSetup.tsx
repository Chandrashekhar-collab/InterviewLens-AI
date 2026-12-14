import { useState } from 'react';
import { Presentation, Play, Plus, Trash2 } from 'lucide-react';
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
import { PresentationConfig } from '../../types/session';

export interface PresentationSetupProps {
  onStart: (config: PresentationConfig) => void;
}

export function PresentationSetup({ onStart }: PresentationSetupProps) {
  const [title, setTitle] = useState('Adaptive AI-Based Assessment System — Capstone Defense');
  const [targetMinutes, setTargetMinutes] = useState(5);
  const [slides, setSlides] = useState([
    {
      slideNumber: 1,
      title: 'Problem Statement & Motivation',
      notes: 'Introduce the problem: lack of automated, structured, zero-cost presentation and interview coaching for students. Highlight traditional coaching costs and anxiety.',
    },
    {
      slideNumber: 2,
      title: 'System Architecture & Modular Design',
      notes: 'Explain the decoupled frontend SPA architecture, Web Audio RMS level metering, deterministic mock engine, and contract-first API design.',
    },
    {
      slideNumber: 3,
      title: 'Hardware Readiness & Privacy Framework',
      notes: 'Detail our zero-storage privacy policy: user opt-in hardware, no cloud streaming of media, local Web Audio analysis, and immediate track disposal.',
    },
    {
      slideNumber: 4,
      title: 'Observable Telemetry & Evaluation Rubric',
      notes: 'Clarify that our system measures observable physical signals (speech rate, pause counts, slide transitions) rather than unscientific psychological claims.',
    },
    {
      slideNumber: 5,
      title: 'Conclusion, Impact & Live Demonstration',
      notes: 'Summarize results, zero-budget execution on standard student laptops, future backend integration milestones, and invite questions.',
    },
  ]);

  const addSlide = () => {
    const nextNum = slides.length + 1;
    setSlides((prev) => [
      ...prev,
      {
        slideNumber: nextNum,
        title: `Slide ${nextNum}: Key Topic`,
        notes: 'Enter talking points and slide outline notes here...',
      },
    ]);
  };

  const removeSlide = (index: number) => {
    if (slides.length <= 1) return;
    setSlides((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((s, idx) => ({ ...s, slideNumber: idx + 1 }))
    );
  };

  const updateSlide = (index: number, field: 'title' | 'notes', val: string) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === index ? { ...s, [field]: val } : s))
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStart({
      title: title.trim() || 'Presentation Rehearsal',
      targetDurationMinutes: targetMinutes,
      slides,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-violet-950/80 border border-violet-800/60 flex items-center justify-center text-violet-400">
              <Presentation className="w-4 h-4" />
            </div>
            <CardTitle>Configure Presentation Rehearsal</CardTitle>
          </div>
          <CardDescription>
            Establish rehearsal time boundaries and slide presenter notes to track speaking pacing during rehearsal.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          <Input
            label="Presentation Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Final Year Capstone Presentation"
            required
            helperText="The topic or project title for this rehearsal run."
          />

          <Select
            label="Allocated Time Boundary (Target Duration)"
            value={targetMinutes.toString()}
            onChange={(e) => setTargetMinutes(Number(e.target.value))}
            options={[
              { value: '3', label: '3 Minutes (Lightning Talk / Pitch)' },
              { value: '5', label: '5 Minutes (Standard Conference / Viva Presentation)' },
              { value: '10', label: '10 Minutes (Detailed Academic Project Defense)' },
              { value: '15', label: '15 Minutes (Comprehensive Seminar)' },
              { value: '20', label: '20 Minutes (Keynote Rehearsal)' },
            ]}
            helperText="Visual pacing gauges will alert you as you approach this target time."
          />

          {/* Slide Notes Section */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between pb-1 border-b border-slate-800/60">
              <span className="text-xs font-semibold text-slate-200">
                Slide Outline & Presenter Notes ({slides.length} Slides)
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addSlide}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Slide
              </Button>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {slides.map((slide, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2.5 animate-fade-in"
                >
                  <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-violet-400 shrink-0">
                      Slide {idx + 1}
                    </span>
                    <div className="flex-1 min-w-[180px]">
                      <Input
                        value={slide.title}
                        onChange={(e) => updateSlide(idx, 'title', e.target.value)}
                        placeholder="Slide Title / Topic"
                        className="text-xs py-1.5 h-8"
                      />
                    </div>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeSlide(idx)}
                        className="text-slate-500 hover:text-rose-400 p-1.5 rounded transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                        aria-label={`Remove slide ${idx + 1}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <Textarea
                    rows={2}
                    value={slide.notes}
                    onChange={(e) => updateSlide(idx, 'notes', e.target.value)}
                    placeholder="Key talking points for this slide..."
                    className="text-xs py-1.5"
                  />
                </div>
              ))}
            </div>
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
            Enter Rehearsal Studio
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
