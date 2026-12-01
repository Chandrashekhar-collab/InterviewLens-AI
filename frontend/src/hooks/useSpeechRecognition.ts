import { useState, useEffect, useRef, useCallback } from 'react';

// Web Speech API interface declarations for TypeScript compatibility
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface ISpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
}

export function useSpeechRecognition() {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognitionRef = useRef<ISpeechRecognition | null>(null);
  const isExplicitStopRef = useRef(false);
  const sessionFinalRef = useRef('');
  const currentFinalRef = useRef('');

  useEffect(() => {
    // Feature detection for Web Speech API
    const SpeechRecognitionAPI =
      (window as unknown as { SpeechRecognition?: new () => ISpeechRecognition }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => ISpeechRecognition }).webkitSpeechRecognition;

    if (SpeechRecognitionAPI) {
      setIsSupported(true);
      try {
        const recognition = new SpeechRecognitionAPI();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'en-US';

        recognition.onresult = (event: SpeechRecognitionEvent) => {
          let currentFinal = '';
          let currentInterim = '';

          // Iterate deterministically through all event results to prevent interim duplication
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i];
            if (res.isFinal) {
              currentFinal += res[0].transcript + ' ';
            } else {
              currentInterim += res[0].transcript;
            }
          }

          currentFinalRef.current = currentFinal;
          const combined = (sessionFinalRef.current + currentFinal + currentInterim).trim();
          setTranscript(combined);
        };

        recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
          // 'no-speech' is common and non-fatal
          if (event.error === 'no-speech') {
            return;
          }
          if (event.error === 'not-allowed') {
            setError('Microphone permission was denied for speech recognition.');
          } else {
            setError(`Speech recognition encountered an issue (${event.error}).`);
          }
          setIsListening(false);
        };

        recognition.onend = () => {
          // If listening was still expected and not explicitly stopped, restart continuous listening
          if (!isExplicitStopRef.current && recognitionRef.current) {
            sessionFinalRef.current += currentFinalRef.current;
            currentFinalRef.current = '';
            try {
              recognitionRef.current.start();
            } catch {
              setIsListening(false);
            }
          } else {
            sessionFinalRef.current += currentFinalRef.current;
            currentFinalRef.current = '';
            setIsListening(false);
          }
        };

        recognitionRef.current = recognition;
      } catch {
        setIsSupported(false);
      }
    } else {
      setIsSupported(false);
    }

    return () => {
      isExplicitStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignored
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const startListening = useCallback(() => {
    if (!recognitionRef.current || !isSupported) return;
    setError(null);
    isExplicitStopRef.current = false;
    try {
      recognitionRef.current.start();
      setIsListening(true);
    } catch {
      // If already started, ignore error
      setIsListening(true);
    }
  }, [isSupported]);

  const stopListening = useCallback(() => {
    isExplicitStopRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignored
      }
    }
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    sessionFinalRef.current = '';
    currentFinalRef.current = '';
    setTranscript('');
    setError(null);
  }, []);

  return {
    isSupported,
    isListening,
    transcript,
    error,
    startListening,
    stopListening,
    resetTranscript,
    setTranscript,
  };
}
