import type {
  InterviewEvaluationHistoryResponse,
  InterviewPerformanceReportResponse,
  InterviewResponse,
  PaginationParams,
  PresentationReportResponse,
  PresentationResponse,
  SessionUuid,
} from '../../types/api';
import { getInterviewEvaluationHistory } from './evaluationApi';
import { type RequestOptions } from './httpClient';
import { getInterviewReport, listInterviews } from './interviewApi';
import { getPresentationReport, listPresentations } from './presentationApi';

export function fetchInterviewReport(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewPerformanceReportResponse> {
  return getInterviewReport(interviewId, options);
}

export function fetchPresentationReport(
  presentationId: SessionUuid,
  options?: RequestOptions,
): Promise<PresentationReportResponse> {
  return getPresentationReport(presentationId, options);
}

export function fetchInterviewEvaluationHistory(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewEvaluationHistoryResponse> {
  return getInterviewEvaluationHistory(interviewId, options);
}

export function fetchInterviewHistory(
  params?: PaginationParams,
  options?: RequestOptions,
): Promise<InterviewResponse[]> {
  return listInterviews(params, options);
}

export function fetchPresentationHistory(
  params?: PaginationParams,
  options?: RequestOptions,
): Promise<PresentationResponse[]> {
  return listPresentations(params, options);
}
