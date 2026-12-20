import React, { useRef, useState } from 'react';
import { Cloud, FileText, FileUp, Info, Upload } from 'lucide-react';
import { Alert, Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from '../../components/common';
import {
  isDeckEndpointUnavailableError,
  toNormalizedApiError,
  uploadDeck,
  validateDeckFileSelection,
} from '../../services/api';
import { addLocalMockDeckFromFile } from '../../services/decks/mockDeckStore';
import type { PptDeckDetailResponse } from '../../types/api';

export interface PptUploadDropzoneProps {
  liveMode: boolean;
  isAuthenticated: boolean;
  onDeckUploaded: (deck: PptDeckDetailResponse) => void;
  onSwitchToMockMode?: () => void;
}

export function PptUploadDropzone({
  liveMode,
  isAuthenticated,
  onDeckUploaded,
  onSwitchToMockMode,
}: PptUploadDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const handleFileCandidate = (file: File | null) => {
    setErrorMessage(null);
    setSuccessNotice(null);
    setBackendUnavailable(false);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validationError = validateDeckFileSelection(file);
    if (validationError) {
      setSelectedFile(null);
      setErrorMessage(validationError);
      return;
    }

    setSelectedFile(file);
    if (!customTitle.trim()) {
      const stem = file.name.replace(/\.(pptx|pdf)$/i, '').replace(/[_-]+/g, ' ').trim();
      setCustomTitle(stem);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    handleFileCandidate(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);
    setBackendUnavailable(false);

    if (!selectedFile) {
      setErrorMessage('Select a .pptx or .pdf presentation file first.');
      return;
    }

    const validationError = validateDeckFileSelection(selectedFile);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    if (liveMode && !isAuthenticated) {
      setErrorMessage('Sign in before uploading a deck to Live Backend Sync.');
      return;
    }

    setIsUploading(true);
    try {
      const deck = liveMode
        ? await uploadDeck(selectedFile, customTitle.trim() || undefined)
        : await addLocalMockDeckFromFile(selectedFile, customTitle.trim() || undefined);

      setSuccessNotice(
        `Processed "${deck.title}" (${deck.slide_count} slide${deck.slide_count === 1 ? '' : 's'}). Ready for rehearsal.`,
      );
      setSelectedFile(null);
      setCustomTitle('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      onDeckUploaded(deck);
    } catch (error) {
      if (liveMode && isDeckEndpointUnavailableError(error)) {
        setBackendUnavailable(true);
        setErrorMessage(
          'Backend /api/v1/decks/upload is not active on the connected backend yet ([STATUS: PROPOSED] in docs/api-contract.md). Switch to Local Mock Mode to test PPTX/PDF slide previews locally.',
        );
      } else {
        const message = liveMode
          ? toNormalizedApiError(error).message
          : error instanceof Error
          ? error.message
          : 'Unable to process presentation file.';
        setErrorMessage(message);
      }
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <Card className="border-line bg-canvas shadow-card">
      <CardHeader className="pb-4 border-b border-line">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-accent-tint border border-accent-border flex items-center justify-center text-accent-dark shrink-0">
              <FileUp className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <CardTitle className="text-base">Upload Personal Presentation</CardTitle>
              <CardDescription className="text-xs">
                Supports PowerPoint (.pptx) and PDF (.pdf) files up to 25 MB (max 40 slides).
              </CardDescription>
            </div>
          </div>

          <Badge variant={liveMode ? 'success' : 'neutral'} size="sm" hasDot={liveMode}>
            {liveMode ? 'Live Backend Upload' : 'Local Mock Browser Parser'}
          </Badge>
        </div>
      </CardHeader>

      <form onSubmit={(e) => void handleUploadSubmit(e)}>
        <CardContent className="p-5 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-accent bg-accent-tint'
                : 'border-line-strong bg-surface-subtle hover:border-ink/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pptx,.pdf,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/pdf"
              onChange={(e) => handleFileCandidate(e.target.files?.[0] ?? null)}
              className="sr-only"
              id="ppt-deck-file-input"
              aria-label="Choose presentation file (.pptx or .pdf)"
            />

            <div className="space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-canvas border border-line flex items-center justify-center mx-auto text-ink">
                <Upload className="w-5 h-5 text-accent" aria-hidden="true" />
              </div>

              {selectedFile ? (
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-ink flex items-center justify-center gap-1.5">
                    <FileText className="w-4 h-4 text-accent shrink-0" aria-hidden="true" />
                    <span className="break-all">{selectedFile.name}</span>
                  </p>
                  <p className="text-xs text-ink-secondary tabular-nums">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB selected
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="text-sm font-medium text-ink">
                    Drag and drop your `.pptx` or `.pdf` deck here
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Legacy binary `.ppt` macros are disabled for security. Maximum 25 MB / 40 slides.
                  </p>
                </div>
              )}

              <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {selectedFile ? 'Choose Different File' : 'Browse Presentation File'}
                </Button>
                {selectedFile && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isUploading}
                    onClick={() => {
                      handleFileCandidate(null);
                      setCustomTitle('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </div>

          <Input
            label="Presentation Title (Optional)"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Defaults to uploaded filename"
            disabled={isUploading}
            helperText="Displayed across your Slide Deck Library and rehearsal completion reports."
          />

          <div className="p-3 rounded-lg bg-surface-subtle border border-line text-[11px] text-ink-secondary flex items-start gap-2 leading-relaxed">
            {liveMode ? (
              <>
                <Cloud className="w-4 h-4 text-accent shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Live Backend Sync uploads your file to your private account storage (`POST /api/v1/decks/upload`), extracts slide text &amp; speaker notes, and renders slide images via LibreOffice/PDFium when configured on the backend.
                </span>
              </>
            ) : (
              <>
                <Info className="w-4 h-4 text-ink-secondary shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Local Mock Mode stays strictly inside your browser with zero network calls: `.pptx` slide titles, text, and notes are extracted locally into crisp structured slide cards in volatile session memory.
                </span>
              </>
            )}
          </div>

          {errorMessage && (
            <Alert variant="error" title="Deck upload failed">
              <div className="space-y-2">
                <p>{errorMessage}</p>
                {backendUnavailable && onSwitchToMockMode && (
                  <Button type="button" variant="outline" size="sm" onClick={onSwitchToMockMode}>
                    Switch to Local Mock Mode
                  </Button>
                )}
              </div>
            </Alert>
          )}

          {successNotice && (
            <Alert variant="success" title="Deck ready">
              {successNotice}
            </Alert>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="primary"
              size="md"
              isLoading={isUploading}
              disabled={!selectedFile || isUploading || (liveMode && !isAuthenticated)}
              leftIcon={<FileUp className="w-4 h-4" />}
            >
              {isUploading
                ? 'Processing Slides…'
                : liveMode
                ? 'Upload & Process Deck'
                : 'Load into Local Deck Library'}
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}
