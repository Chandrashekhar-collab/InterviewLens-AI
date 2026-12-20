import type {
  GestureObservationBatchRequest,
  GestureObservationSummaryResponse,
  HeadOrientationBatchRequest,
  HeadOrientationSummaryResponse,
  SessionUuid,
} from '../../types/api';
import { ApiClientError, httpClient, type RequestOptions } from './httpClient';

const MIN_TELEMETRY_BATCH_SIZE = 1;
const MAX_TELEMETRY_BATCH_SIZE = 5000;

function validateTelemetryBatch<T extends { timestamp_ms: number }>(
  samples: T[],
  label: string,
): T[] {
  if (samples.length < MIN_TELEMETRY_BATCH_SIZE || samples.length > MAX_TELEMETRY_BATCH_SIZE) {
    throw new ApiClientError({
      kind: 'validation_error',
      status: 422,
      code: 'VALIDATION_ERROR',
      message: `${label} batch must contain between ${MIN_TELEMETRY_BATCH_SIZE} and ${MAX_TELEMETRY_BATCH_SIZE} samples.`,
    });
  }

  return samples.map((sample) => {
    if (!Number.isFinite(sample.timestamp_ms) || sample.timestamp_ms < 0) {
      throw new ApiClientError({
        kind: 'validation_error',
        status: 422,
        code: 'VALIDATION_ERROR',
        message: `${label} sample timestamp_ms must be a non-negative integer.`,
      });
    }
    return {
      ...sample,
      timestamp_ms: Math.trunc(sample.timestamp_ms),
    };
  });
}

export async function submitInterviewHeadOrientation(
  interviewId: SessionUuid,
  payload: HeadOrientationBatchRequest,
  options?: RequestOptions,
): Promise<HeadOrientationSummaryResponse> {
  const normalizedSamples = validateTelemetryBatch(payload.samples, 'Head-orientation');
  return httpClient.post<HeadOrientationSummaryResponse>(
    `/interviews/${interviewId}/telemetry/head-orientation`,
    { ...payload, samples: normalizedSamples },
    options,
  );
}

export async function submitInterviewGestures(
  interviewId: SessionUuid,
  payload: GestureObservationBatchRequest,
  options?: RequestOptions,
): Promise<GestureObservationSummaryResponse> {
  const normalizedSamples = validateTelemetryBatch(payload.samples, 'Gesture-observation');
  return httpClient.post<GestureObservationSummaryResponse>(
    `/interviews/${interviewId}/telemetry/gestures`,
    { ...payload, samples: normalizedSamples },
    options,
  );
}

export async function submitPresentationHeadOrientation(
  presentationId: SessionUuid,
  payload: HeadOrientationBatchRequest,
  options?: RequestOptions,
): Promise<HeadOrientationSummaryResponse> {
  const normalizedSamples = validateTelemetryBatch(payload.samples, 'Head-orientation');
  return httpClient.post<HeadOrientationSummaryResponse>(
    `/presentations/${presentationId}/telemetry/head-orientation`,
    { ...payload, samples: normalizedSamples },
    options,
  );
}

export async function submitPresentationGestures(
  presentationId: SessionUuid,
  payload: GestureObservationBatchRequest,
  options?: RequestOptions,
): Promise<GestureObservationSummaryResponse> {
  const normalizedSamples = validateTelemetryBatch(payload.samples, 'Gesture-observation');
  return httpClient.post<GestureObservationSummaryResponse>(
    `/presentations/${presentationId}/telemetry/gestures`,
    { ...payload, samples: normalizedSamples },
    options,
  );
}
