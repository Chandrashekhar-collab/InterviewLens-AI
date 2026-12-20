import type {
  AnswerEvaluationResponse,
  AudioAnswerEvaluationRequest,
  InterviewEvaluationHistoryResponse,
  SessionUuid,
  TextAnswerEvaluationRequest,
} from '../../types/api';
import { httpClient, type RequestOptions } from './httpClient';

export function submitTextAnswerEvaluation(
  payload: TextAnswerEvaluationRequest,
  options?: RequestOptions,
): Promise<AnswerEvaluationResponse> {
  return httpClient.post<AnswerEvaluationResponse>('/evaluations/text', payload, options);
}

export function submitAudioAnswerEvaluation(
  recordingId: SessionUuid,
  payload?: AudioAnswerEvaluationRequest,
  options?: RequestOptions,
): Promise<AnswerEvaluationResponse> {
  return httpClient.post<AnswerEvaluationResponse>(
    `/evaluations/audio/${recordingId}`,
    payload,
    options,
  );
}

export function getInterviewEvaluationHistory(
  interviewId: SessionUuid,
  options?: RequestOptions,
): Promise<InterviewEvaluationHistoryResponse> {
  return httpClient.get<InterviewEvaluationHistoryResponse>(
    `/evaluations/interview/${interviewId}`,
    options,
  );
}

export function getEvaluationById(
  evaluationId: SessionUuid,
  options?: RequestOptions,
): Promise<AnswerEvaluationResponse> {
  return httpClient.get<AnswerEvaluationResponse>(`/evaluations/${evaluationId}`, options);
}
