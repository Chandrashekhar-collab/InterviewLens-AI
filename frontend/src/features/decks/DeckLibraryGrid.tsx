import { useEffect, useState } from 'react';
import {
  Eye,
  FileText,
  Layers,
  Play,
  Presentation,
  Trash2,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  EmptyState,
  LoadingSpinner,
  Modal,
  Skeleton,
} from '../../components/common';
import { fetchDeckSlideImageBlob } from '../../services/api';
import type { PptDeckDetailResponse, PptDeckResponse } from '../../types/api';

export interface DeckLibraryGridProps {
  decks: PptDeckResponse[];
  liveMode: boolean;
  isLoading?: boolean;
  selectedDeckId?: string | null;
  mockDeckPreviews?: Record<string, string | undefined>;
  onLoadDeckDetail: (deckId: string) => Promise<PptDeckDetailResponse | null>;
  onPracticeDeck: (deck: PptDeckResponse) => void | Promise<void>;
  onDeleteDeck: (deckId: string) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Recently added';
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function DeckThumbnailPreview({
  deck,
  liveMode,
  mockPreviewUrl,
}: {
  deck: PptDeckResponse;
  liveMode: boolean;
  mockPreviewUrl?: string;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [thumbFailed, setThumbFailed] = useState(false);

  useEffect(() => {
    if (!liveMode || deck.processing_status !== 'ready') {
      setBlobUrl(null);
      return;
    }

    let cancelled = false;
    let activeObjectUrl: string | null = null;
    const controller = new AbortController();

    fetchDeckSlideImageBlob(deck.id, 0, 'thumbnail', { signal: controller.signal })
      .then((blob) => {
        if (cancelled) return;
        activeObjectUrl = URL.createObjectURL(blob);
        setBlobUrl(activeObjectUrl);
        setThumbFailed(false);
      })
      .catch(() => {
        if (!cancelled) {
          setThumbFailed(true);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
      }
    };
  }, [deck.id, deck.processing_status, liveMode]);

  const resolvedSrc = liveMode ? blobUrl : mockPreviewUrl ?? null;

  if (resolvedSrc && !thumbFailed) {
    return (
      <div className="aspect-video w-full rounded-lg border border-line bg-canvas overflow-hidden">
        <img
          src={resolvedSrc}
          alt={`${deck.title} slide 1 thumbnail`}
          className="w-full h-full object-contain bg-canvas"
        />
      </div>
    );
  }

  return (
    <div className="aspect-video w-full rounded-lg border border-line bg-surface-subtle flex flex-col items-center justify-center p-4 text-center">
      <Presentation className="w-7 h-7 text-accent mb-1.5" aria-hidden="true" />
      <p className="text-xs font-semibold text-ink line-clamp-2">{deck.title}</p>
      <p className="text-[11px] text-ink-secondary mt-0.5 tabular-nums">
        {deck.slide_count} slide{deck.slide_count === 1 ? '' : 's'} · {deck.file_format.toUpperCase()}
      </p>
    </div>
  );
}

export function DeckLibraryGrid({
  decks,
  liveMode,
  isLoading = false,
  selectedDeckId = null,
  mockDeckPreviews = {},
  onLoadDeckDetail,
  onPracticeDeck,
  onDeleteDeck,
}: DeckLibraryGridProps) {
  const [previewDeck, setPreviewDeck] = useState<PptDeckDetailResponse | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<PptDeckResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleOpenPreview = async (deck: PptDeckResponse) => {
    setPreviewError(null);
    setIsLoadingPreview(true);
    setPreviewDeck({
      ...deck,
      slides: [],
    });

    try {
      const detail = await onLoadDeckDetail(deck.id);
      if (detail) {
        setPreviewDeck(detail);
      } else {
        setPreviewError('Could not load slides for this presentation.');
      }
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Failed to load slide outline.');
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onDeleteDeck(deleteTarget.id);
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete deck.');
    } finally {
      setIsDeleting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <Skeleton variant="rectangular" className="h-72 w-full rounded-xl" />
        <Skeleton variant="rectangular" className="h-72 w-full rounded-xl" />
        <Skeleton variant="rectangular" className="h-72 w-full rounded-xl" />
      </div>
    );
  }

  if (decks.length === 0) {
    return (
      <EmptyState
        icon={<Layers className="w-6 h-6 text-ink-secondary" />}
        title="No presentation decks uploaded yet"
        description={
          liveMode
            ? 'Upload a .pptx or .pdf slide deck above to practice with actual slides, speaker notes, and rehearsal telemetry.'
            : 'Load a .pptx or .pdf file above or switch modes to manage your presentation decks.'
        }
      />
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {decks.map((deck) => {
          const isSelected = selectedDeckId === deck.id;
          const isReady = deck.processing_status === 'ready';
          return (
            <Card
              key={deck.id}
              className={`flex flex-col justify-between transition-all ${
                isSelected
                  ? 'border-accent-border bg-accent-tint/35 shadow-card-hover'
                  : 'border-line bg-canvas hover:border-line-strong'
              }`}
            >
              <CardContent className="p-4 space-y-3.5">
                <DeckThumbnailPreview
                  deck={deck}
                  liveMode={liveMode}
                  mockPreviewUrl={mockDeckPreviews[deck.id]}
                />

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="default" size="sm">
                      {deck.file_format.toUpperCase()}
                    </Badge>
                    <Badge
                      variant={deck.render_mode === 'rendered_images' ? 'success' : 'neutral'}
                      size="sm"
                    >
                      {deck.render_mode === 'rendered_images'
                        ? 'Rendered Slides'
                        : 'Structured Cards'}
                    </Badge>
                    <Badge
                      variant={
                        deck.processing_status === 'ready'
                          ? 'info'
                          : deck.processing_status === 'failed'
                          ? 'error'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {deck.processing_status}
                    </Badge>
                  </div>

                  <h3 className="text-sm font-semibold text-ink line-clamp-2 break-words">
                    {deck.title}
                  </h3>

                  <p className="text-[11px] text-ink-secondary flex items-center gap-1 truncate">
                    <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{deck.original_filename}</span>
                  </p>

                  <div className="flex items-center justify-between text-[11px] text-ink-secondary tabular-nums pt-0.5">
                    <span>
                      {deck.slide_count} slide{deck.slide_count === 1 ? '' : 's'}
                    </span>
                    <span>
                      {formatBytes(deck.file_size_bytes)} · {formatDate(deck.created_at)}
                    </span>
                  </div>

                  {deck.error_message && (
                    <p className="text-[11px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md p-2">
                      {deck.error_message}
                    </p>
                  )}
                </div>
              </CardContent>

              <CardFooter className="p-3 bg-surface-subtle/60 border-t border-line flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleOpenPreview(deck)}
                    leftIcon={<Eye className="w-3.5 h-3.5" />}
                  >
                    Preview
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(deck);
                    }}
                    aria-label={`Delete deck ${deck.title}`}
                    className="text-ink-secondary hover:text-[#DC2626] hover:bg-[#FEF2F2]"
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    Delete
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  disabled={!isReady}
                  onClick={() => void onPracticeDeck(deck)}
                  leftIcon={<Play className="w-3.5 h-3.5" />}
                >
                  Practice
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      {/* Slide Outline & Extracted Content Preview Modal */}
      <Modal
        isOpen={Boolean(previewDeck)}
        onClose={() => {
          setPreviewDeck(null);
          setPreviewError(null);
        }}
        title={previewDeck ? `Slide Preview — ${previewDeck.title}` : 'Slide Preview'}
        description={
          previewDeck
            ? `${previewDeck.slide_count} slide${previewDeck.slide_count === 1 ? '' : 's'} · ${previewDeck.original_filename}`
            : undefined
        }
        size="lg"
        footer={
          previewDeck && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setPreviewDeck(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={previewDeck.processing_status !== 'ready'}
                onClick={() => {
                  const target = previewDeck;
                  setPreviewDeck(null);
                  void onPracticeDeck(target);
                }}
                leftIcon={<Play className="w-3.5 h-3.5" />}
              >
                Start Rehearsal with Deck
              </Button>
            </>
          )
        }
      >
        {isLoadingPreview ? (
          <div className="flex items-center justify-center py-8 gap-2 text-xs text-ink-secondary">
            <LoadingSpinner size="sm" label="Loading slides" />
            <span>Loading deck slide details…</span>
          </div>
        ) : previewError ? (
          <Alert variant="error" title="Could not inspect slides">
            {previewError}
          </Alert>
        ) : previewDeck ? (
          <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
            {previewDeck.slides.map((slide) => (
              <div
                key={slide.slide_index}
                className="p-3.5 rounded-lg bg-surface-subtle border border-line space-y-1.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">
                    Slide {slide.slide_index + 1}: {slide.title}
                  </span>
                  <Badge variant="neutral" size="sm">
                    {slide.has_rendered_image ? 'Image + Text' : 'Text Card'}
                  </Badge>
                </div>
                {slide.extracted_text && (
                  <p className="text-ink-secondary whitespace-pre-wrap leading-relaxed">
                    {slide.extracted_text}
                  </p>
                )}
                {slide.speaker_notes && (
                  <p className="text-[11px] text-accent-dark bg-accent-tint border border-accent-border rounded px-2.5 py-1.5">
                    <span className="font-semibold">Speaker Notes:</span> {slide.speaker_notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : null}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        title="Delete Uploaded Presentation?"
        description="Removes this presentation deck and its rendered slide files from your library."
        size="sm"
        footer={
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              isLoading={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {isDeleting ? 'Deleting…' : 'Delete Deck'}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs text-ink-secondary">
          <p>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-ink">{deleteTarget?.title}</span>?
          </p>
          <p>
            Any previously completed rehearsal reports remain preserved safely in your assessment history.
          </p>
          {deleteError && (
            <Alert variant="error" title="Delete failed">
              {deleteError}
            </Alert>
          )}
        </div>
      </Modal>
    </>
  );
}
