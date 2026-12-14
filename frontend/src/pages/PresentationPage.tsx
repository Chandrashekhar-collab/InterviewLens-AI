import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, Badge, Button } from '../components/common';
import { PresentationSetup, PresentationStudio, PresentationCompletion } from '../features/presentation';
import { PresentationConfig, PresentationSessionSummary } from '../types/session';

type PresentationStage = 'setup' | 'studio' | 'completion';

export function PresentationPage() {
  const [stage, setStage] = useState<PresentationStage>('setup');
  const [config, setConfig] = useState<PresentationConfig | null>(null);
  const [summary, setSummary] = useState<PresentationSessionSummary | null>(null);

  const handleStart = (newConfig: PresentationConfig) => {
    setConfig(newConfig);
    setStage('studio');
  };

  const handleComplete = (sessionSummary: PresentationSessionSummary) => {
    setSummary(sessionSummary);
    setStage('completion');
  };

  const handleCancel = () => {
    setStage('setup');
    setConfig(null);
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
            title="Presentation Rehearsal Studio"
            subtitle="Rehearse slide-by-slide presentations with pacing stopwatch, outline teleprompter, and opt-in hardware tools"
            badge={
              <Badge variant="default" size="sm" hasDot>
                Pacing Stopwatch Active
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
          <PresentationSetup onStart={handleStart} />
        </div>
      )}

      {stage === 'studio' && config && (
        <PresentationStudio
          config={config}
          onComplete={handleComplete}
          onCancel={handleCancel}
        />
      )}

      {stage === 'completion' && summary && (
        <PresentationCompletion
          summary={summary}
          onRestart={handleRestart}
        />
      )}
    </div>
  );
}
