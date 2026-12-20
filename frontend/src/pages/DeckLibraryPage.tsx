import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Cloud, Layers, Play, RefreshCw } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Badge, Button, Card, CardContent, PageHeader } from '../components/common';
import { useAuth } from '../context/AuthContext';
import { DeckLibraryGrid, PptUploadDropzone } from '../features/decks';
import {
  apiConfig,
  deleteDeck,
  getDeck,
  isDeckEndpointUnavailableError,
  listDecks,
  toNormalizedApiError,
} from '../services/api';
import {
  deleteMockDeck,
  getMockDeck,
  listMockDecks,
} from '../services/decks/mockDeckStore';
import type { PptDeckDetailResponse, PptDeckResponse } from '../types/api';

export function DeckLibraryPage() {
  const navigate = useNavigate();
  const { status: authStatus, isAuthenticated, user } = useAuth();

  const [liveMode, setLiveMode] = useState<boolean>(() => !apiConfig.useMock);
  const [decks, setDecks] = useState<PptDeckResponse[]>([]);
  const [mockPreviews, setMockPreviews] = useState<Record<string, string | undefined>>({});
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState<boolean>(false);

  const loadDecks = useCallback(async () => {
    setLoadError(null);
    setBackendUnavailable(false);

    if (!liveMode) {
      const localList = listMockDecks();
      const previewMap: Record<string, string | undefined> = {};
      for (const item of localList) {
        const detail = getMockDeck(item.id);
        previewMap[item.id] = detail?.slides[0]?.local_preview_url;
      }
      setMockPreviews(previewMap);
      setDecks(localList);
      return;
    }

    if (authStatus === 'loading') {
      return;
    }
    if (!isAuthenticated) {
      setDecks([]);
      return;
    }

    setIsLoading(true);
    try {
      const remoteDecks = await listDecks({ skip: 0, limit: 50 });
      setDecks(remoteDecks);
    } catch (error) {
      if (isDeckEndpointUnavailableError(error)) {
        setBackendUnavailable(true);
        setLoadError(
          'Backend /api/v1/decks endpoints are not active on the connected server yet ([STATUS: PROPOSED] in docs/api-contract.md). Switch to Local Mock Mode below to upload and preview slides locally.',
        );
      } else {
        setLoadError(toNormalizedApiError(error).message);
      }
      setDecks([]);
    } finally {
      setIsLoading(false);
    }
  }, [authStatus, isAuthenticated, liveMode]);

  useEffect(() => {
    void loadDecks();
  }, [loadDecks]);

  const handleDeckUploaded = (deck: PptDeckDetailResponse) => {
    const { slides, ...summary } = deck;
    setDecks((prev) => [summary, ...prev.filter((d) => d.id !== deck.id)]);
    if (!liveMode) {
      setMockPreviews((prev) => ({
        ...prev,
        [deck.id]: slides[0]?.local_preview_url,
      }));
    }
  };

  const handleLoadDeckDetail = async (deckId: string): Promise<PptDeckDetailResponse | null> => {
    if (!liveMode) {
      return getMockDeck(deckId);
    }
    return getDeck(deckId);
  };

  const handleDeleteDeck = async (deckId: string): Promise<void> => {
    if (!liveMode) {
      deleteMockDeck(deckId);
      setDecks((prev) => prev.filter((d) => d.id !== deckId));
      return;
    }
    await deleteDeck(deckId);
    setDecks((prev) => prev.filter((d) => d.id !== deckId));
  };

  const handlePracticeDeck = (deck: PptDeckResponse) => {
    const modeParam = liveMode ? 'live' : 'mock';
    navigate(`/presentation?deckId=${encodeURIComponent(deck.id)}&mode=${modeParam}`);
  };

  return (
    <div className="space-y-6 animate-fade-up max-w-6xl mx-auto">
      <PageHeader
        title="Personal Slide Decks (PPTX & PDF)"
        subtitle="Upload presentations, preview slide outlines and speaker notes, and launch timed slide rehearsals"
        badge={
          <Badge variant={liveMode ? 'success' : 'default'} size="sm" hasDot>
            {liveMode ? 'Live Deck Storage' : 'Local Mock Library'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/presentation">
              <Button variant="primary" size="sm" leftIcon={<Play className="w-3.5 h-3.5" />}>
                Presentation Studio
              </Button>
            </Link>
            <Link to="/">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Dashboard
              </Button>
            </Link>
          </div>
        }
      />

      {/* Explicit Mode Switcher Card matching PresentationSetup */}
      <Card className="border-line bg-canvas">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5">
            <span className="text-xs font-semibold text-ink flex items-center gap-1.5">
              <Cloud className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
              Deck Storage Mode
            </span>
            <p className="text-[11px] text-ink-secondary leading-relaxed">
              Local Mock Mode keeps uploaded files strictly inside browser memory. Live Backend Sync connects to `/api/v1/decks/*`.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={liveMode}
                onChange={(e) => setLiveMode(e.target.checked)}
                className="h-4 w-4 rounded border-line-strong bg-canvas accent-[#16A34A] focus:ring-ink"
              />
              <Badge variant={liveMode ? 'success' : 'neutral'} size="sm" hasDot={liveMode}>
                {liveMode ? 'Live Backend Sync' : 'Local Mock Mode'}
              </Badge>
            </label>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadDecks()}
              disabled={isLoading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {liveMode && authStatus !== 'loading' && !isAuthenticated && (
        <Alert variant="warning" title="Sign in required for Live Backend Deck Storage">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Uploaded presentations are private to your authenticated InterviewLens AI account.
            </span>
            <div className="flex items-center gap-2">
              <Link to="/login" state={{ from: '/decks' }}>
                <Button size="sm" variant="primary">
                  Sign In
                </Button>
              </Link>
              <Button size="sm" variant="outline" onClick={() => setLiveMode(false)}>
                Use Local Mock Mode
              </Button>
            </div>
          </div>
        </Alert>
      )}

      {liveMode && isAuthenticated && user && (
        <p className="text-xs text-accent-dark font-medium px-1">
          Signed in as <span className="font-semibold">{user.full_name}</span> — deck requests target your private account.
        </p>
      )}

      {/* Upload Dropzone */}
      <PptUploadDropzone
        liveMode={liveMode}
        isAuthenticated={isAuthenticated}
        onDeckUploaded={handleDeckUploaded}
        onSwitchToMockMode={() => setLiveMode(false)}
      />

      {/* Library Listing */}
      <section aria-labelledby="deck-library-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-accent" aria-hidden="true" />
            <h2 id="deck-library-heading" className="text-base font-semibold text-ink">
              Your Slide Decks ({decks.length})
            </h2>
          </div>
          <span className="text-xs text-ink-secondary">
            Click Practice to launch the interactive Slide Presentation Studio
          </span>
        </div>

        {loadError && (
          <Alert variant={backendUnavailable ? 'info' : 'error'} title="Could not load backend decks">
            <div className="space-y-2">
              <p>{loadError}</p>
              {backendUnavailable && (
                <Button type="button" variant="outline" size="sm" onClick={() => setLiveMode(false)}>
                  Switch to Local Mock Mode
                </Button>
              )}
            </div>
          </Alert>
        )}

        <DeckLibraryGrid
          decks={decks}
          liveMode={liveMode}
          isLoading={isLoading}
          mockDeckPreviews={mockPreviews}
          onLoadDeckDetail={handleLoadDeckDetail}
          onPracticeDeck={handlePracticeDeck}
          onDeleteDeck={handleDeleteDeck}
        />
      </section>
    </div>
  );
}
