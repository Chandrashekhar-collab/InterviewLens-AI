import { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader, Badge, Button } from '../components/common';
import { PresentationSetup, PresentationStudio, PresentationCompletion } from '../features/presentation';
import {
  createPresentation,
  startPresentation,
  toNormalizedApiError,
} from '../services/api';
import type { SessionUuid } from '../types/api';
import { PresentationConfig, PresentationSessionSummary } from '../types/session';

type PresentationStage = 'setup' | 'studio' | 'completion';

export function PresentationPage() {
  const [stage, setStage] = useState<PresentationStage>('setup');
  const [config, setConfig] = useState<PresentationConfig | null>(null);
  const [summary, setSummary] = useState<PresentationSessionSummary | null>(null);
  const [livePresentationId, setLivePresentationId] = useState<SessionUuid | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const handleStart = async (newConfig: PresentationConfig) => {
    setStartError(null);

    if (!newConfig.liveMode) {
      setLivePresentationId(null);
      setConfig(newConfig);
      setStage('studio');
      return;
    }

    setIsStarting(true);
    try {
      const created = await createPresentation({
        title: newConfig.title,
        topic: newConfig.topic || newConfig.title,
        target_audience: newConfig.targetAudience || 'technical_panel',
        target_duration_seconds: newConfig.targetDurationMinutes * 60,
        slide_outline: newConfig.slides.map((s) => s.title),
        ...(newConfig.deckSource === 'uploaded_deck' && newConfig.deckId
          ? { deck_id: newConfig.deckId }
          : {}),
      });

      await startPresentation(created.id);

      setLivePresentationId(created.id);
      setConfig(newConfig);
      setStage('studio');
    } catch (error) {
      const normalized = toNormalizedApiError(error);
      setStartError(normalized.message);
      setLivePresentationId(null);
    } finally {
      setIsStarting(false);
    }
  };

  const handleComplete = (sessionSummary: PresentationSessionSummary) => {
    setSummary(sessionSummary);
    setLivePresentationId(null);
    setStage('completion');
  };

  const handleCancel = () => {
    setStage('setup');
    setConfig(null);
    setLivePresentationId(null);
    setStartError(null);
  };

  const handleRestart = () => {
    setSummary(null);
    setLivePresentationId(null);
    setStartError(null);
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
          <PresentationSetup
            onStart={handleStart}
            isStarting={isStarting}
            startError={startError}
          />
        </div>
      )}

      {stage === 'studio' && config && (
        <PresentationStudio
          config={config}
          presentationId={livePresentationId ?? undefined}
          isLiveMode={Boolean(config.liveMode && livePresentationId)}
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
