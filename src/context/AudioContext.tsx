import React, { createContext, useContext, useCallback, useState, useEffect } from 'react';
import { AudioContextState } from '../types';
import { useWebSocket } from './WebSocketContext';
import { LogService } from '../services/LogService';
import { TranscriptionFactory } from '../core/application/factory/TranscriptionFactory';
import { ConnectionStateChanged } from '../core/domain/events/ConnectionStateChanged';
import { AudioStateChangedEvent } from '../core/domain/entities/AudioCapture';
import { AudioState } from '../types';

interface SystemAudioStateType {
  analyser: AnalyserNode | null;
  audioContext: AudioContext | null;
  mediaStream: MediaStream | null;
  hasSystemAudio: boolean;
  systemAudioError?: string;
}

interface AudioContextValue extends AudioState, AudioContextState {
  startCapture: () => Promise<void>;
  stopCapture: () => void;
  handleTranscript: (transcript: string) => void;
  status: string;
  error: string;
}

const AudioContext = createContext<AudioContextValue | undefined>(undefined);

const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [error, setError] = useState<string>('');
  const [status, setStatus] = useState<string>('Ready to capture');
  const [transcriptBuffer, setTranscriptBuffer] = useState<string>('');
  const [systemAudioState, setSystemAudioState] = useState<SystemAudioStateType>({
    analyser: null,
    audioContext: null,
    mediaStream: null,
    hasSystemAudio: false
  });
  
  const { state: wsState } = useWebSocket();
  const logService = LogService.getInstance();
  const factory = TranscriptionFactory.getInstance();

  const handleConnectionStateChange = useCallback((event: ConnectionStateChanged) => {
    if (!event.connected && event.error) {
      setError(event.error);
    }
  }, []);

  const handleAudioCaptureEvent = useCallback((event: AudioStateChangedEvent) => {
    switch (event.eventType) {
      case 'SYSTEM_AUDIO_READY':
        setSystemAudioState((prev: SystemAudioStateType) => ({ 
          ...prev, 
          hasSystemAudio: true, 
          systemAudioError: undefined 
        }));
        break;
      case 'SYSTEM_AUDIO_ERROR':
        setSystemAudioState((prev: SystemAudioStateType) => ({ 
          ...prev, 
          hasSystemAudio: false, 
          systemAudioError: event.error 
        }));
        if (event.error) {
          setError(event.error);
        }
        break;
      case 'CAPTURE_STATE_CHANGED':
        if (event.error) {
          setError(event.error);
        }
        break;
    }
  }, []);

  // Initialize transcription system
  useEffect(() => {
    let mounted = true;

    const initializeSystem = async () => {
      try {
        const service = await factory.initialize({
          maxBufferSize: 100,
          maxRetries: 5,
          processingIntervalMs: 1000,
          onConnectionStateChange: handleConnectionStateChange
        });

        if (mounted && service) {
          // Set initial system audio state
          setSystemAudioState({
            analyser: service.getAnalyser(),
            audioContext: service.getAudioContext(),
            mediaStream: service.getMediaStream(),
            hasSystemAudio: false
          });

          // Subscribe to audio capture events
          const audioCapture = factory.getAudioCapture();
          if (audioCapture) {
            audioCapture.onStateChange(handleAudioCaptureEvent);
          }
        }
      } catch (error) {
        if (mounted) {
          setError(error instanceof Error ? error.message : 'Failed to initialize system');
          logService.error(error instanceof Error ? error : new Error('Initialization failed'));
        }
      }
    };

    initializeSystem();

    return () => {
      mounted = false;
      factory.reset();
    };
  }, [handleConnectionStateChange, handleAudioCaptureEvent]);

  const handleTranscript = useCallback((transcript: string) => {
    if (!transcript.trim()) return;
    logService.info('Processing transcript', `Length: ${transcript.length} characters`);
    setTranscriptBuffer(prev => prev + transcript + ' ');
    // Transcripts are now handled automatically by the TranscriptionService
  }, [logService]);

  const startCapture = useCallback(async () => {
    try {
      logService.info('Starting audio capture');
      setError('');
      
      const service = factory.getTranscriptionService();
      if (!service) {
        throw new Error('Transcription service not initialized');
      }

      const result = await service.startTranscription();

      if (!result.success) {
        throw new Error(result.error || 'Failed to start capture');
      }

      setIsCapturing(true);
      setStatus('Select a window/tab to share audio from...');
      logService.info('Audio capture started');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start capture';
      setError(message);
      logService.error(error instanceof Error ? error : new Error(message));
      stopCapture();
    }
  }, [logService]);

  const stopCapture = useCallback(() => {
    logService.info('Stopping audio capture');
    
    const service = factory.getTranscriptionService();
    if (service) {
      service.stopTranscription().catch(error => {
        logService.error(error instanceof Error ? error : new Error(String(error)));
      });
    }

    setIsCapturing(false);
    setStatus('Ready to capture system audio');
    setTranscriptBuffer('');
    logService.info('Audio capture stopped successfully');
  }, [logService]);

  // Update system audio state when service is active
  useEffect(() => {
    if (isCapturing) {
      const service = factory.getTranscriptionService();
      if (service) {
        setSystemAudioState((prev: SystemAudioStateType) => ({
          ...prev,
          analyser: service.getAnalyser(),
          audioContext: service.getAudioContext(),
          mediaStream: service.getMediaStream()
        }));
      }
    }
  }, [isCapturing]);

  const contextValue: AudioContextValue = {
    isCapturing,
    transcriptBuffer,
    lastSpeechTime: null,
    status,
    error,
    startCapture,
    stopCapture,
    handleTranscript,
    systemAudio: {
      hasSystemAudio: systemAudioState.hasSystemAudio,
      systemAudioError: systemAudioState.systemAudioError
    },
    audioContext: systemAudioState.audioContext,
    mediaStream: systemAudioState.mediaStream,
    analyser: systemAudioState.analyser,
    recognition: null // No longer used directly
  };

  return <AudioContext.Provider value={contextValue}>{children}</AudioContext.Provider>;
}

// Export hooks and components consistently for Fast Refresh
const useAudio = () => {
  const context = useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};

export { AudioProvider };
export { useAudio };
