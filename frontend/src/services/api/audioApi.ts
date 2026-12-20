import type {
  AudioRecordingResponse,
  AudioRecordingUploadInput,
  SessionUuid,
  SpeechReportResponse,
  TranscriptResponse,
} from '../../types/api';
import { ApiClientError, httpClient, type RequestOptions } from './httpClient';

/**
 * Uploads an interview audio recording via multipart FormData (`POST /api/v1/audio/upload`).
 * Note: the current backend requires an `interview_id`; standalone presentation uploads are not supported.
 */
export function uploadAudioRecording(
  input: AudioRecordingUploadInput,
  options?: RequestOptions,
): Promise<AudioRecordingResponse> {
  const interviewId = input.interview_id.trim();
  if (!interviewId) {
    return Promise.reject(
      new ApiClientError({
        kind: 'validation_error',
        status: 422,
        code: 'VALIDATION_ERROR',
        message: 'interview_id is required when uploading an audio recording.',
      }),
    );
  }

  const formData = new FormData();
  formData.append('interview_id', interviewId);

  const questionId = input.interview_question_id?.trim();
  if (questionId) {
    formData.append('interview_question_id', questionId);
  }

  const resolvedFilename =
    input.filename?.trim() ||
    (input.file instanceof File && input.file.name ? input.file.name : 'recording.webm');
  formData.append('file', input.file, resolvedFilename);

  return httpClient.post<AudioRecordingResponse>('/audio/upload', formData, options);
}

export function analyzeAudioRecording(
  recordingId: SessionUuid,
  options?: RequestOptions,
): Promise<SpeechReportResponse> {
  return httpClient.post<SpeechReportResponse>(`/audio/${recordingId}/analyze`, undefined, options);
}

export function getAudioRecording(
  recordingId: SessionUuid,
  options?: RequestOptions,
): Promise<AudioRecordingResponse> {
  return httpClient.get<AudioRecordingResponse>(`/audio/${recordingId}`, options);
}

export function getAudioTranscript(
  recordingId: SessionUuid,
  options?: RequestOptions,
): Promise<TranscriptResponse> {
  return httpClient.get<TranscriptResponse>(`/audio/${recordingId}/transcript`, options);
}

export function getAudioSpeechReport(
  recordingId: SessionUuid,
  options?: RequestOptions,
): Promise<SpeechReportResponse> {
  return httpClient.get<SpeechReportResponse>(`/audio/${recordingId}/report`, options);
}
