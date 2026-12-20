import type {
  PaginationParams,
  PresentationCompleteRequest,
  PresentationCreateRequest,
  PresentationReportResponse,
  PresentationResponse,
  PresentationSlidesResponse,
  SessionUuid,
  SlideProgressRequest,
} from '../../types/api';
import { httpClient, type RequestOptions } from './httpClient';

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

export function createPresentation(
  payload: PresentationCreateRequest,
  options?: RequestOptions,
): Promise<PresentationResponse> {
  return httpClient.post<PresentationResponse>('/presentations', payload, options);
}

export function listPresentations(
  params?: PaginationParams,
  options?: RequestOptions,
): Promise<PresentationResponse[]> {
  return httpClient.get<PresentationResponse[]>(
    `/presentations${buildPaginationQuery(params)}`,
    options,
  );
}

export function getPresentation(
  presentationId: SessionUuid,
  options?: RequestOptions,
): Promise<PresentationResponse> {
  return httpClient.get<PresentationResponse>(`/presentations/${presentationId}`, options);
}

export function startPresentation(
  presentationId: SessionUuid,
  options?: RequestOptions,
): Promise<PresentationResponse> {
  return httpClient.post<PresentationResponse>(
    `/presentations/${presentationId}/start`,
    undefined,
    options,
  );
}

export function getPresentationSlides(
  presentationId: SessionUuid,
  options?: RequestOptions,
): Promise<PresentationSlidesResponse> {
  return httpClient.get<PresentationSlidesResponse>(
    `/presentations/${presentationId}/slides`,
    options,
  );
}

export function updatePresentationSlideProgress(
  presentationId: SessionUuid,
  payload: SlideProgressRequest,
  options?: RequestOptions,
): Promise<PresentationResponse> {
  return httpClient.post<PresentationResponse>(
    `/presentations/${presentationId}/slides/progress`,
    payload,
    options,
  );
}

export function completePresentation(
  presentationId: SessionUuid,
  payload?: PresentationCompleteRequest,
  options?: RequestOptions,
): Promise<PresentationReportResponse> {
  return httpClient.post<PresentationReportResponse>(
    `/presentations/${presentationId}/complete`,
    payload,
    options,
  );
}

export function getPresentationReport(
  presentationId: SessionUuid,
  options?: RequestOptions,
): Promise<PresentationReportResponse> {
  return httpClient.get<PresentationReportResponse>(
    `/presentations/${presentationId}/report`,
    options,
  );
}
