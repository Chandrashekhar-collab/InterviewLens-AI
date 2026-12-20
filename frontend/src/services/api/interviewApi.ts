import type {
  ActiveQuestionDetailResponse,
  InterviewCreateRequest,
  InterviewPerformanceReportResponse,
  InterviewResponse,
  NextQuestionRequest,
  NextQuestionResponse,
  PaginationParams,
  SessionUuid,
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

export function createInterview(
  payload: InterviewCreateRequest,
  options?: RequestOptions,
): Promise<InterviewResponse> {
  return httpClient.post<InterviewResponse>('/interviews', payload, options);
}

export function listInterviews(
  params?: PaginationParams,
  options?: RequestOptions,
): Promise<InterviewResponse[]> {
  return httpClient.get<InterviewResponse[]>(`/interviews${buildPaginationQuery(params)}`, options);
}

export function getInterview(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewResponse> {
  return httpClient.get<InterviewResponse>(`/interviews/${interviewId}`, options);
}

export function startInterview(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<ActiveQuestionDetailResponse> {
  return httpClient.post<ActiveQuestionDetailResponse>(
    `/interviews/${interviewId}/start`,
    undefined,
    options,
  );
}

export function getCurrentQuestion(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<ActiveQuestionDetailResponse> {
  return httpClient.get<ActiveQuestionDetailResponse>(
    `/interviews/${interviewId}/questions/current`,
    options,
  );
}

export function getNextAdaptiveQuestion(
  interviewId: SessionUuid,
  payload?: NextQuestionRequest,
  options?: RequestOptions,
): Promise<NextQuestionResponse> {
  return httpClient.post<NextQuestionResponse>(
    `/interviews/${interviewId}/questions/next`,
    payload,
    options,
  );
}

export function completeInterview(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewResponse> {
  return httpClient.post<InterviewResponse>(
    `/interviews/${interviewId}/complete`,
    undefined,
    options,
  );
}

export function abandonInterview(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewResponse> {
  return httpClient.post<InterviewResponse>(
    `/interviews/${interviewId}/abandon`,
    undefined,
    options,
  );
}

export function getInterviewReport(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewPerformanceReportResponse> {
  return httpClient.get<InterviewPerformanceReportResponse>(
    `/interviews/${interviewId}/report`,
    options,
  );
}
