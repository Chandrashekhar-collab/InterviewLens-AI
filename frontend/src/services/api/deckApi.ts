import type {
  DeckDeleteResponse,
  PaginationParams,
  PptDeckDetailResponse,
  PptDeckResponse,
  SessionUuid,
} from '../../types/api';
import { ApiClientError, httpClient, toNormalizedApiError, type RequestOptions } from './httpClient';

export const DECK_MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const DECK_MAX_SLIDES = 40;
export const ALLOWED_DECK_EXTENSIONS = ['.pptx', '.pdf'] as const;

/**
 * Validates filename extension and size client-side before starting multipart upload.
 */
export function validateDeckFileSelection(file: File): string | null {
  const lowerName = file.name.toLowerCase();
  const hasSupportedExtension = ALLOWED_DECK_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  if (!hasSupportedExtension) {
    return 'Unsupported file format. Upload a PowerPoint (.pptx) or PDF (.pdf) presentation.';
  }
  if (file.size <= 0) {
    return 'Selected presentation file is empty.';
  }
  if (file.size > DECK_MAX_FILE_SIZE_BYTES) {
    return 'Presentation file exceeds the 25 MB upload limit.';
  }
  return null;
}

/**
 * Detects whether a backend error indicates `/api/v1/decks/*` endpoints have not been
 * deployed on the running backend server yet (`[STATUS: PROPOSED]`).
 */
export function isDeckEndpointUnavailableError(error: unknown): boolean {
  const normalized = toNormalizedApiError(error);
  return normalized.status === 404 || normalized.status === 405 || normalized.status === 501;
}

function buildPaginationQuery(params?: PaginationParams): string {
  if (!params) return '';
  const query = new URLSearchParams();
  if (typeof params.skip === 'number') {
    query.set('skip', String(params.skip));
  }
  if (typeof params.limit === 'number') {
    query.set('limit', String(params.limit));
  }
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
}

export function uploadDeck(
  file: File,
  title?: string,
  options?: RequestOptions,
): Promise<PptDeckDetailResponse> {
  const validationError = validateDeckFileSelection(file);
  if (validationError) {
    return Promise.reject(
      new ApiClientError({
        kind: 'validation_error',
        status: 422,
        code: 'VALIDATION_ERROR',
        message: validationError,
      }),
    );
  }

  const formData = new FormData();
  formData.append('file', file, file.name);

  const trimmedTitle = title?.trim();
  if (trimmedTitle) {
    formData.append('title', trimmedTitle);
  }

  // LibreOffice / PDFium rendering on CPU may exceed the standard 10s timeout on larger decks.
  return httpClient.post<PptDeckDetailResponse>('/decks/upload', formData, {
    timeoutMs: 60000,
    ...options,
  });
}

export function listDecks(
  params?: PaginationParams,
  options?: RequestOptions,
): Promise<PptDeckResponse[]> {
  return httpClient.get<PptDeckResponse[]>(`/decks${buildPaginationQuery(params)}`, options);
}

export function getDeck(
  deckId: SessionUuid,
  options?: RequestOptions,
): Promise<PptDeckDetailResponse> {
  return httpClient.get<PptDeckDetailResponse>(`/decks/${deckId}`, options);
}

export function deleteDeck(
  deckId: SessionUuid,
  options?: RequestOptions,
): Promise<DeckDeleteResponse | void> {
  return httpClient.delete<DeckDeleteResponse | void>(`/decks/${deckId}`, options);
}

export function fetchDeckSlideImageBlob(
  deckId: SessionUuid,
  slideIndex: number,
  variant: 'image' | 'thumbnail' = 'image',
  options?: RequestOptions,
): Promise<Blob> {
  return httpClient.getBlob(`/decks/${deckId}/slides/${slideIndex}/${variant}`, options);
}
