import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Info,
  Maximize2,
  Minimize2,
  Presentation,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardFooter, CardHeader, CardTitle, LoadingSpinner } from '../../components/common';
import { fetchDeckSlideImageBlob } from '../../services/api';
import type { DeckRenderMode, PresentationSourceType } from '../../types/api';
import type { PresentationSlideConfig } from '../../types/session';

export interface SlideCanvasViewerProps {
  deckTitle: string;
  slides: PresentationSlideConfig[];
  currentSlideIndex: number;
  visitedSlides: Set<number>;
  deckId?: string;
  deckSource?: PresentationSourceType;
  renderMode?: DeckRenderMode;
  isLiveMode: boolean;
  isInteractionBlocked?: boolean;
  onSelectSlide: (index: number) => void;
  onPrevSlide: () => void;
  onNextSlide: () => void;
  onCompleteRehearsal: () => void;
}

export function SlideCanvasViewer({
  deckTitle,
  slides,
  currentSlideIndex,
  visitedSlides,
  deckId,
  deckSource = 'manual_outline',
  renderMode,
  isLiveMode,
  isInteractionBlocked = false,
  onSelectSlide,
  onPrevSlide,
  onNextSlide,
  onCompleteRehearsal,
}: SlideCanvasViewerProps) {
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(true);
  const [activeImageState, setActiveImageState] = useState<{
    deckKey: string | undefined;
    url: string | null;
  }>({ deckKey: deckId, url: null });
  const [isImageLoading, setIsImageLoading] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [thumbnailState, setThumbnailState] = useState<{
    deckKey: string | undefined;
    urls: Record<number, string>;
  }>({ deckKey: deckId, urls: {} });

  const activeImageUrl = activeImageState.deckKey === deckId ? activeImageState.url : null;
  const thumbnailUrls = thumbnailState.deckKey === deckId ? thumbnailState.urls : {};

  const currentSlide = slides[currentSlideIndex] ?? slides[0];
  const isUploadedDeck = deckSource === 'uploaded_deck';
  const shouldFetchBackendImages = Boolean(
    isUploadedDeck &&
      isLiveMode &&
      deckId &&
      currentSlide?.hasRenderedImage &&
      !currentSlide?.localPreviewUrl,
  );

  // Reset state immediately and revoke all cached Object URLs whenever deckId changes or on unmount
  useEffect(() => {
    const cache = blobCacheRef.current;
    setActiveImageState({ deckKey: deckId, url: null });
    setThumbnailState({ deckKey: deckId, urls: {} });
    setImageLoadFailed(false);
    setIsImageLoading(false);

    return () => {
      for (const objectUrl of cache.values()) {
        URL.revokeObjectURL(objectUrl);
      }
      cache.clear();
    };
  }, [deckId]);

  // Load main slide image (backend Blob in Live mode or local SVG URI in Mock mode)
  useEffect(() => {
    if (!currentSlide) return;

    if (currentSlide.localPreviewUrl) {
      setActiveImageState({ deckKey: deckId, url: currentSlide.localPreviewUrl });
      setImageLoadFailed(false);
      setIsImageLoading(false);
      return;
    }

    if (!shouldFetchBackendImages || !deckId) {
      setActiveImageState({ deckKey: deckId, url: null });
      setImageLoadFailed(false);
      setIsImageLoading(false);
      return;
    }

    const cacheKey = `img-${deckId}-${currentSlideIndex}`;
    const existing = blobCacheRef.current.get(cacheKey);
    if (existing) {
      setActiveImageState({ deckKey: deckId, url: existing });
      setImageLoadFailed(false);
      setIsImageLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setActiveImageState({ deckKey: deckId, url: null });
    setIsImageLoading(true);
    setImageLoadFailed(false);

    fetchDeckSlideImageBlob(deckId, currentSlideIndex, 'image', { signal: controller.signal })
      .then((blob) => {
        if (cancelled) return;
        const objectUrl = URL.createObjectURL(blob);
        blobCacheRef.current.set(cacheKey, objectUrl);
        setActiveImageState({ deckKey: deckId, url: objectUrl });
        setIsImageLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setImageLoadFailed(true);
          setIsImageLoading(false);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [currentSlide, currentSlideIndex, deckId, shouldFetchBackendImages]);

  // Progressively load thumbnails when presenting a backend-rendered uploaded deck
  useEffect(() => {
    if (!isUploadedDeck || !isLiveMode || !deckId) return;

    const controller = new AbortController();
    let cancelled = false;

    slides.forEach((slide, idx) => {
      if (!slide.hasRenderedImage || slide.localPreviewUrl) return;
      const cacheKey = `thumb-${deckId}-${idx}`;
      const existing = blobCacheRef.current.get(cacheKey);
      if (existing) {
        setThumbnailState((prev) => {
          const baseUrls = prev.deckKey === deckId ? prev.urls : {};
          if (baseUrls[idx] === existing) return prev;
          return { deckKey: deckId, urls: { ...baseUrls, [idx]: existing } };
        });
        return;
      }

      fetchDeckSlideImageBlob(deckId, idx, 'thumbnail', { signal: controller.signal })
        .then((blob) => {
          if (cancelled) return;
          const objectUrl = URL.createObjectURL(blob);
          blobCacheRef.current.set(cacheKey, objectUrl);
          setThumbnailState((prev) => {
            const baseUrls = prev.deckKey === deckId ? prev.urls : {};
            return { deckKey: deckId, urls: { ...baseUrls, [idx]: objectUrl } };
          });
        })
        .catch(() => {
          // Non-blocking: numbered slide pill remains usable if thumbnail fetch fails
        });
    });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [deckId, isLiveMode, isUploadedDeck, slides]);

  // Track Fullscreen API state accurately when Escape or browser chrome exits fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement === viewerContainerRef.current));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Keyboard ArrowLeft / ArrowRight navigation (ignored when typing or modal open)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isInteractionBlocked) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'ArrowRight') {
        if (currentSlideIndex < slides.length - 1) {
          e.preventDefault();
          onNextSlide();
        }
      } else if (e.key === 'ArrowLeft') {
        if (currentSlideIndex > 0) {
          e.preventDefault();
          onPrevSlide();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentSlideIndex, isInteractionBlocked, onNextSlide, onPrevSlide, slides.length]);

  const toggleFullscreen = async () => {
    const el = viewerContainerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (typeof el.requestFullscreen === 'function') {
        await el.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted embeds
    }
  };

  const progressPct = slides.length > 0 ? Math.round(((currentSlideIndex + 1) / slides.length) * 100) : 0;

  return (
    <div ref={viewerContainerRef} className={isFullscreen ? 'bg-canvas p-4 sm:p-6 overflow-y-auto h-full flex flex-col justify-between' : ''}>
      <Card className="h-full flex flex-col justify-between border-line bg-canvas">
        <div>
          <CardHeader className="pb-3 border-b border-line">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-accent-dark flex items-center gap-1.5">
                  <Presentation className="w-3.5 h-3.5 text-accent" aria-hidden="true" />
                  <span>
                    {isUploadedDeck ? 'Uploaded Slide Stage' : 'Presenter Slide Outline'}
                  </span>
                </span>
                {isUploadedDeck && renderMode && (
                  <Badge variant={renderMode === 'rendered_images' ? 'success' : 'neutral'} size="sm">
                    {renderMode === 'rendered_images' ? 'Rendered View' : 'Structured Card View'}
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-ink-secondary tabular-nums">
                  Slide {currentSlideIndex + 1} of {slides.length} ({progressPct}%)
                </span>
                {typeof document !== 'undefined' && document.fullscreenEnabled && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void toggleFullscreen()}
                    aria-label={isFullscreen ? 'Exit fullscreen slide view' : 'Enter fullscreen slide view'}
                    className="p-1.5"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-3.5 h-3.5 text-ink" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5 text-ink-secondary" />
                    )}
                  </Button>
                )}
              </div>
            </div>

            <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden mt-2">
              <div
                className="h-full bg-accent transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <CardTitle
              key={`title-${currentSlideIndex}`}
              className="text-lg text-ink mt-2 animate-slide-fade"
            >
              {currentSlide?.title ?? `Slide ${currentSlideIndex + 1}`}
            </CardTitle>
          </CardHeader>

          <CardContent className="p-5 space-y-4">
            {/* Actual Slide Viewport */}
            {isUploadedDeck ? (
              <div className="space-y-3">
                <div className="relative aspect-video w-full rounded-xl border border-line bg-canvas shadow-card overflow-hidden flex items-center justify-center">
                  {isImageLoading ? (
                    <div className="flex flex-col items-center gap-2 text-xs text-ink-secondary">
                      <LoadingSpinner size="sm" label="Loading slide" />
                      <span>Rendering slide {currentSlideIndex + 1}…</span>
                    </div>
                  ) : activeImageUrl && !imageLoadFailed ? (
                    <img
                      src={activeImageUrl}
                      alt={`${deckTitle} — Slide ${currentSlideIndex + 1}: ${currentSlide?.title ?? ''}`}
                      className="w-full h-full object-contain bg-canvas animate-fade-in"
                    />
                  ) : (
                    <div className="w-full h-full p-6 sm:p-8 flex flex-col justify-between bg-canvas text-left overflow-y-auto">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="success" size="sm">
                            Structured Slide Card
                          </Badge>
                          <span className="text-[11px] font-mono text-ink-secondary tabular-nums">
                            {currentSlideIndex + 1} / {slides.length}
                          </span>
                        </div>
                        <h3 className="text-lg sm:text-xl font-bold text-ink leading-snug">
                          {currentSlide?.title}
                        </h3>
                        <div className="border-t border-line pt-3 text-xs sm:text-sm text-ink leading-relaxed whitespace-pre-wrap">
                          {currentSlide?.extractedText?.trim() ||
                            currentSlide?.notes.trim() || (
                              <span className="text-ink-secondary italic">
                                No extracted text found for this slide.
                              </span>
                            )}
                        </div>
                      </div>
                      <p className="text-[11px] text-ink-secondary pt-3 border-t border-line">
                        {deckTitle}
                      </p>
                    </div>
                  )}
                </div>

                {renderMode === 'structured_cards' && (
                  <div className="px-3 py-2 rounded-lg bg-surface-subtle border border-line text-[11px] text-ink-secondary flex items-center gap-2">
                    <Info className="w-3.5 h-3.5 text-ink-secondary shrink-0" aria-hidden="true" />
                    <span>
                      Displaying clean structured slide cards. Full PPTX visual layout rendering activates when headless LibreOffice is configured on the backend.
                    </span>
                  </div>
                )}

                {/* Collapsible Presenter Speaker Notes */}
                <div className="rounded-xl border border-line bg-surface-subtle overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setNotesOpen((prev) => !prev)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-ink hover:bg-[#EBEDEF]/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink"
                    aria-expanded={notesOpen}
                  >
                    <span>Speaker Notes &amp; Extracted Slide Points</span>
                    {notesOpen ? (
                      <ChevronUp className="w-4 h-4 text-ink-secondary" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-ink-secondary" />
                    )}
                  </button>
                  {notesOpen && (
                    <div className="px-4 pb-3.5 pt-1 text-xs text-ink leading-relaxed whitespace-pre-wrap border-t border-line bg-canvas">
                      {currentSlide?.notes?.trim() || currentSlide?.extractedText?.trim() || (
                        <span className="text-ink-secondary italic">
                          No speaker notes attached to this slide.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* Existing Manual Slide Outline Workspace (100% Preserved) */
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-wider">
                  Talking Points &amp; Notes
                </span>
                <div
                  key={`notes-${currentSlideIndex}`}
                  className="p-4 rounded-xl bg-surface-subtle border border-line text-sm text-ink leading-relaxed min-h-[220px] whitespace-pre-wrap animate-slide-fade"
                >
                  {currentSlide?.notes.trim() || (
                    <span className="text-ink-secondary italic">
                      No talking points or notes entered for this slide.
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Thumbnail Strip / Slide Index Selector */}
            <div className="pt-1">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-wider">
                  {isUploadedDeck ? 'Slide Thumbnails & Navigation' : 'Slide Index'}
                </span>
                <span className="text-[11px] text-ink-secondary">
                  Visited {visitedSlides.size} / {slides.length} · Tip: Use ← / → arrow keys
                </span>
              </div>

              {isUploadedDeck ? (
                <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5">
                  {slides.map((slide, idx) => {
                    const thumbSrc = slide.localPreviewUrl || thumbnailUrls[idx];
                    const isCurrent = idx === currentSlideIndex;
                    const isVisited = visitedSlides.has(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onSelectSlide(idx)}
                        aria-current={isCurrent ? 'step' : undefined}
                        className={`shrink-0 w-28 rounded-lg border p-1.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                          isCurrent
                            ? 'border-accent bg-accent-tint shadow-card'
                            : isVisited
                            ? 'border-accent-border bg-canvas hover:bg-surface-subtle'
                            : 'border-line bg-surface-subtle hover:border-line-strong'
                        }`}
                      >
                        <div className="aspect-video w-full rounded border border-line bg-canvas overflow-hidden flex items-center justify-center mb-1">
                          {thumbSrc ? (
                            <img
                              src={thumbSrc}
                              alt={`Thumbnail slide ${idx + 1}`}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span className="text-[10px] font-mono font-bold text-ink-secondary">
                              {idx + 1}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] font-medium text-ink block truncate">
                          {idx + 1}. {slide.title}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {slides.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onSelectSlide(idx)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                        idx === currentSlideIndex
                          ? 'bg-ink text-white font-semibold shadow-card'
                          : 'bg-surface-subtle text-ink border border-line hover:bg-[#EBEDEF]'
                      }`}
                    >
                      Slide {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </div>

        <CardFooter className="py-3 px-5 flex items-center justify-between border-t border-line bg-surface-subtle/60">
          <Button
            variant="outline"
            size="sm"
            onClick={onPrevSlide}
            disabled={currentSlideIndex === 0}
            leftIcon={<ChevronLeft className="w-4 h-4" />}
          >
            Previous Slide
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={
              currentSlideIndex === slides.length - 1
                ? onCompleteRehearsal
                : onNextSlide
            }
            rightIcon={
              currentSlideIndex === slides.length - 1 ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )
            }
          >
            {currentSlideIndex === slides.length - 1
              ? 'Complete Rehearsal'
              : 'Next Slide'}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
