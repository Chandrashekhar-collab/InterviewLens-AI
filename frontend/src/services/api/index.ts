export {
  apiConfig,
  ApiClientError,
  httpClient,
  registerAuthTokenProvider,
  toNormalizedApiError,
  type ApiRuntimeConfig,
  type AuthTokenProvider,
  type RequestOptions,
} from './httpClient';
export { checkBackendHealth } from './healthApi';
export {
  registerUser,
  loginUser,
  refreshAuthTokens,
  logoutUser,
  fetchCurrentUser,
} from './authApi';
export {
  createInterview,
  listInterviews,
  getInterview,
  startInterview,
  getCurrentQuestion,
  getNextAdaptiveQuestion,
  completeInterview,
  abandonInterview,
  getInterviewReport,
} from './interviewApi';
export {
  submitTextAnswerEvaluation,
  submitAudioAnswerEvaluation,
  getInterviewEvaluationHistory,
  getEvaluationById,
} from './evaluationApi';
export {
  uploadAudioRecording,
  analyzeAudioRecording,
  getAudioRecording,
  getAudioTranscript,
  getAudioSpeechReport,
} from './audioApi';
export {
  createPresentation,
  listPresentations,
  getPresentation,
  startPresentation,
  getPresentationSlides,
  updatePresentationSlideProgress,
  completePresentation,
  getPresentationReport,
} from './presentationApi';
export {
  ALLOWED_DECK_EXTENSIONS,
  DECK_MAX_FILE_SIZE_BYTES,
  DECK_MAX_SLIDES,
  deleteDeck,
  fetchDeckSlideImageBlob,
  getDeck,
  isDeckEndpointUnavailableError,
  listDecks,
  uploadDeck,
  validateDeckFileSelection,
} from './deckApi';
export {
  submitInterviewHeadOrientation,
  submitInterviewGestures,
  submitPresentationHeadOrientation,
  submitPresentationGestures,
} from './telemetryApi';
export {
  fetchInterviewReport,
  fetchPresentationReport,
  fetchInterviewEvaluationHistory,
  fetchInterviewHistory,
  fetchPresentationHistory,
} from './reportsApi';
