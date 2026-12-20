import { useCallback, useEffect, useState } from 'react';
import { Cloud, FileUp, Layers, Play, Plus, Presentation, Trash2 } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  LoadingSpinner,
  Select,
  Textarea,
} from '../../components/common';
import { useAuth } from '../../context/AuthContext';
import {
  apiConfig,
  getDeck,
  isDeckEndpointUnavailableError,
  listDecks,
  toNormalizedApiError,
} from '../../services/api';
import {
  buildPresentationConfigFromDeck,
  getMockDeck,
  listMockDecks,
} from '../../services/decks/mockDeckStore';
import type {
  PresentationSourceType,
  PptDeckDetailResponse,
  PptDeckResponse,
} from '../../types/api';
import { PresentationConfig } from '../../types/session';
import { PptUploadDropzone } from '../decks';

export interface PresentationSetupProps {
  onStart: (config: PresentationConfig) => void | Promise<void>;
  isStarting?: boolean;
  startError?: string | null;
}

export function PresentationSetup({
  onStart,
  isStarting = false,
  startError = null,
}: PresentationSetupProps) {
  const { status: authStatus, isAuthenticated, user } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentRouteTarget = `${location.pathname}${location.search}${location.hash}`;

  const queryDeckId = searchParams.get('deckId')?.trim() || '';
  const queryMode = searchParams.get('mode')?.trim().toLowerCase();

  const [sourceMode, setSourceMode] = useState<PresentationSourceType>(() =>
    queryDeckId ? 'uploaded_deck' : 'manual_outline',
  );
  const [liveMode, setLiveMode] = useState<boolean>(() => {
    if (queryMode === 'live') return true;
    if (queryMode === 'mock') return false;
    return !apiConfig.useMock;
  });

  const [title, setTitle] = useState('Adaptive AI-Based Assessment System — Capstone Defense');
  const [topic, setTopic] = useState('Adaptive AI-Based Interview and Presentation Assessment');
  const [targetAudience, setTargetAudience] = useState('technical_panel');
  const [targetMinutes, setTargetMinutes] = useState(5);
  const [validationError, setValidationError] = useState<string | null>(null);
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

  // Uploaded / Personal Slide Deck selection state
  const [availableDecks, setAvailableDecks] = useState<PptDeckResponse[]>([]);
  const [selectedDeckId, setSelectedDeckId] = useState<string>(queryDeckId);
  const [selectedDeckDetail, setSelectedDeckDetail] = useState<PptDeckDetailResponse | null>(null);
  const [isLoadingDecks, setIsLoadingDecks] = useState(false);
  const [isLoadingDeckDetail, setIsLoadingDeckDetail] = useState(false);
  const [deckLoadError, setDeckLoadError] = useState<string | null>(null);
  const [deckEndpointUnavailable, setDeckEndpointUnavailable] = useState(false);
  const [showInlineUploader, setShowInlineUploader] = useState(false);

  const loadAvailableDecks = useCallback(async () => {
    if (sourceMode !== 'uploaded_deck') return;
    setDeckLoadError(null);
    setDeckEndpointUnavailable(false);

    if (!liveMode) {
      const localDecks = listMockDecks();
      setAvailableDecks(localDecks);
      setSelectedDeckId((prev) => {
        if (prev && localDecks.some((d) => d.id === prev)) return prev;
        return localDecks[0]?.id ?? '';
      });
      return;
    }

    if (authStatus === 'loading' || !isAuthenticated) {
      setAvailableDecks([]);
      return;
    }

    setIsLoadingDecks(true);
    try {
      const remoteDecks = await listDecks({ skip: 0, limit: 50 });
      setAvailableDecks(remoteDecks);
      setSelectedDeckId((prev) => {
        if (prev && remoteDecks.some((d) => d.id === prev)) return prev;
        return remoteDecks.find((d) => d.processing_status === 'ready')?.id ?? remoteDecks[0]?.id ?? '';
      });
    } catch (error) {
      if (isDeckEndpointUnavailableError(error)) {
        setDeckEndpointUnavailable(true);
        setDeckLoadError(
          'Backend /api/v1/decks endpoints are not active on this server yet ([STATUS: PROPOSED] in docs/api-contract.md). Switch to Local Mock Mode to rehearse uploaded PPTX/PDF decks now.',
        );
      } else {
        setDeckLoadError(toNormalizedApiError(error).message);
      }
      setAvailableDecks([]);
    } finally {
      setIsLoadingDecks(false);
    }
  }, [authStatus, isAuthenticated, liveMode, sourceMode]);

  useEffect(() => {
    void loadAvailableDecks();
  }, [loadAvailableDecks]);

  useEffect(() => {
    if (sourceMode !== 'uploaded_deck' || !selectedDeckId) {
      setSelectedDeckDetail(null);
      return;
    }

    if (!liveMode) {
      const detail = getMockDeck(selectedDeckId);
      setSelectedDeckDetail(detail);
      return;
    }

    if (!isAuthenticated) {
      setSelectedDeckDetail(null);
      return;
    }

    let cancelled = false;
    setIsLoadingDeckDetail(true);
    getDeck(selectedDeckId)
      .then((detail) => {
        if (!cancelled) {
          setSelectedDeckDetail(detail);
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setSelectedDeckDetail(null);
          setDeckLoadError(toNormalizedApiError(error).message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingDeckDetail(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, liveMode, selectedDeckId, sourceMode]);

  const addSlide = () => {
    if (slides.length >= 50) return;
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

  const handleUploadedInlineDeck = (deck: PptDeckDetailResponse) => {
    const { slides: _s, ...summary } = deck;
    setAvailableDecks((prev) => [summary, ...prev.filter((d) => d.id !== deck.id)]);
    setSelectedDeckId(deck.id);
    setSelectedDeckDetail(deck);
    setShowInlineUploader(false);
    setValidationError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const trimmedAudience = targetAudience.trim() || 'technical_panel';

    if (sourceMode === 'uploaded_deck') {
      if (liveMode && !isAuthenticated) {
        setValidationError('Sign in first to rehearse a live backend presentation session.');
        return;
      }
      if (!selectedDeckDetail) {
        setValidationError('Select or upload a ready PPTX/PDF presentation deck first.');
        return;
      }
      if (selectedDeckDetail.processing_status !== 'ready') {
        setValidationError('Selected deck is not ready for presentation.');
        return;
      }

      const deckConfig = buildPresentationConfigFromDeck(selectedDeckDetail, {
        targetDurationMinutes: targetMinutes,
        targetAudience: trimmedAudience,
        liveMode,
      });

      void onStart(deckConfig);
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedTopic = topic.trim() || trimmedTitle;
    const normalizedSlides = slides.map((s, idx) => ({
      ...s,
      slideNumber: idx + 1,
      title: s.title.trim(),
    }));

    if (liveMode) {
      if (!isAuthenticated) {
        setValidationError('Sign in first to create and sync a live backend presentation session.');
        return;
      }
      if (trimmedTitle.length < 3 || trimmedTitle.length > 200) {
        setValidationError('Presentation title must be between 3 and 200 characters for live sync.');
        return;
      }
      if (trimmedTopic.length < 3 || trimmedTopic.length > 300) {
        setValidationError('Presentation topic must be between 3 and 300 characters for live sync.');
        return;
      }
      if (trimmedAudience.length < 2 || trimmedAudience.length > 150) {
        setValidationError('Target audience must be between 2 and 150 characters.');
        return;
      }
      if (normalizedSlides.length < 1 || normalizedSlides.length > 50) {
        setValidationError('Provide between 1 and 50 slides.');
        return;
      }
      if (normalizedSlides.some((s) => s.title.length === 0)) {
        setValidationError('Every slide must have a non-empty title before syncing to the backend.');
        return;
      }
    }

    void onStart({
      title: trimmedTitle || 'Presentation Rehearsal',
      topic: trimmedTopic || undefined,
      targetAudience: trimmedAudience || undefined,
      liveMode,
      deckSource: 'manual_outline',
      targetDurationMinutes: targetMinutes,
      slides: normalizedSlides.map((s, idx) => ({
        ...s,
        title: s.title || `Slide ${idx + 1}`,
      })),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-3xl mx-auto space-y-6 animate-fade-up">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark">
              <Presentation className="w-4 h-4" />
            </div>
            <CardTitle>Configure Presentation Rehearsal</CardTitle>
          </div>
          <CardDescription>
            Choose a personal uploaded PPTX/PDF slide deck or customize a manual outline with speaker talking points.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Presentation Source Mode Tabs */}
          <div className="space-y-2">
            <span className="text-xs font-semibold text-ink block">
              Presentation Source
            </span>
            <div
              role="tablist"
              aria-label="Presentation source type"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 rounded-xl bg-surface-subtle border border-line"
            >
              <button
                type="button"
                role="tab"
                aria-selected={sourceMode === 'manual_outline'}
                onClick={() => {
                  setSourceMode('manual_outline');
                  setValidationError(null);
                }}
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  sourceMode === 'manual_outline'
                    ? 'bg-canvas text-ink font-semibold shadow-card border border-line'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <Presentation className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Manual Slide Outline</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={sourceMode === 'uploaded_deck'}
                onClick={() => {
                  setSourceMode('uploaded_deck');
                  setValidationError(null);
                }}
                className={`flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                  sourceMode === 'uploaded_deck'
                    ? 'bg-canvas text-ink font-semibold shadow-card border border-line'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                <span>Personal Slide Deck (PPTX / PDF)</span>
              </button>
            </div>
          </div>

          {/* Explicit Mock vs Live Backend Mode Toggle */}
          <div className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  Session Synchronization Mode
                </span>
                <p className="text-[11px] text-ink-secondary leading-relaxed">
                  Mock mode runs locally in volatile memory without login. Enable live backend sync to persist slides, telemetry, and reports.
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
                Live backend presentation persistence requires an authenticated account.{' '}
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
                Signed in as <span className="font-semibold">{user.full_name}</span>. Slide outline, transitions, and vision telemetry will sync to the backend.
              </p>
            )}
          </div>

          {(validationError || startError) && (
            <Alert variant="error" title="Unable to start rehearsal">
              {validationError || startError}
            </Alert>
          )}

          {sourceMode === 'uploaded_deck' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-line">
                <span className="text-xs font-semibold text-ink">
                  Select Slide Deck ({availableDecks.length} available)
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowInlineUploader((prev) => !prev)}
                    leftIcon={<FileUp className="w-3.5 h-3.5" />}
                  >
                    {showInlineUploader ? 'Hide Uploader' : 'Upload PPTX / PDF'}
                  </Button>
                  <Link to="/decks">
                    <Button type="button" variant="ghost" size="sm">
                      Open Deck Library
                    </Button>
                  </Link>
                </div>
              </div>

              {showInlineUploader && (
                <PptUploadDropzone
                  liveMode={liveMode}
                  isAuthenticated={isAuthenticated}
                  onDeckUploaded={handleUploadedInlineDeck}
                  onSwitchToMockMode={() => setLiveMode(false)}
                />
              )}

              {deckLoadError && (
                <Alert variant={deckEndpointUnavailable ? 'info' : 'error'} title="Deck catalog notice">
                  <div className="space-y-2">
                    <p>{deckLoadError}</p>
                    {deckEndpointUnavailable && (
                      <Button type="button" variant="outline" size="sm" onClick={() => setLiveMode(false)}>
                        Switch to Local Mock Mode
                      </Button>
                    )}
                  </div>
                </Alert>
              )}

              {isLoadingDecks ? (
                <div className="flex items-center gap-2 p-4 rounded-lg bg-surface-subtle border border-line text-xs text-ink-secondary">
                  <LoadingSpinner size="sm" label="Loading decks" />
                  <span>Loading your slide decks…</span>
                </div>
              ) : availableDecks.length > 0 ? (
                <Select
                  label="Uploaded Presentation Deck"
                  value={selectedDeckId}
                  onChange={(e) => setSelectedDeckId(e.target.value)}
                  options={availableDecks.map((d) => ({
                    value: d.id,
                    label: `${d.title} (${d.slide_count} slides · ${d.file_format.toUpperCase()})`,
                  }))}
                  helperText="Slides, extracted text, and speaker notes load into the interactive Slide Stage."
                />
              ) : (
                <div className="p-4 rounded-lg bg-surface-subtle border border-line text-xs text-ink-secondary">
                  No uploaded decks found in the active mode. Click <span className="font-semibold text-ink">Upload PPTX / PDF</span> above or switch to <span className="font-semibold text-ink">Manual Slide Outline</span>.
                </div>
              )}

              {isLoadingDeckDetail && (
                <div className="flex items-center gap-2 text-xs text-ink-secondary">
                  <LoadingSpinner size="sm" label="Loading deck slides" />
                  <span>Loading deck slide details…</span>
                </div>
              )}

              {selectedDeckDetail && (
                <div className="p-3.5 rounded-xl bg-accent-tint/40 border border-accent-border space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink">{selectedDeckDetail.title}</span>
                    <Badge variant="success" size="sm">
                      {selectedDeckDetail.slide_count} slides ready
                    </Badge>
                  </div>
                  <p className="text-[11px] text-ink-secondary">
                    Source: {selectedDeckDetail.original_filename} · Render mode:{' '}
                    <span className="font-medium text-ink">{selectedDeckDetail.render_mode}</span>
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Target Audience"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="e.g., technical_panel"
                  disabled={isStarting}
                />
                <Select
                  label="Allocated Time Boundary"
                  value={targetMinutes.toString()}
                  onChange={(e) => setTargetMinutes(Number(e.target.value))}
                  options={[
                    { value: '3', label: '3 Minutes (Lightning Talk / Pitch)' },
                    { value: '5', label: '5 Minutes (Standard Conference / Viva Presentation)' },
                    { value: '10', label: '10 Minutes (Detailed Academic Project Defense)' },
                    { value: '15', label: '15 Minutes (Comprehensive Seminar)' },
                    { value: '20', label: '20 Minutes (Keynote Rehearsal)' },
                  ]}
                />
              </div>
            </div>
          ) : (
            <>
              <Input
                label="Presentation Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Final Year Capstone Presentation"
                disabled={isStarting}
                required
                helperText="The topic or project title for this rehearsal run."
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Presentation Topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g., Distributed Systems Architecture"
                  disabled={isStarting}
                  helperText="Topic metadata stored in backend sessions."
                />
                <Input
                  label="Target Audience"
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value)}
                  placeholder="e.g., technical_panel"
                  disabled={isStarting}
                  helperText="Intended audience context (e.g., technical_panel)."
                />
              </div>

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
                <div className="flex items-center justify-between pb-1.5 border-b border-line">
                  <span className="text-xs font-semibold text-ink">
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
                      className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-2.5 animate-fade-in"
                    >
                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-ink shrink-0">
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
                            className="text-ink-secondary hover:text-[#DC2626] p-1.5 rounded transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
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
            </>
          )}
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
            disabled={
              isStarting ||
              (liveMode && !isAuthenticated) ||
              (sourceMode === 'uploaded_deck' && !selectedDeckDetail)
            }
            className="w-full sm:w-auto"
            rightIcon={<Play className="w-4 h-4" />}
          >
            {isStarting ? 'Creating Session…' : 'Enter Rehearsal Studio'}
          </Button>
        </CardFooter>
      </Card>
    </form>
  );
}
